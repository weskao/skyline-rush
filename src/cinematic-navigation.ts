import type { Object3D, PerspectiveCamera } from 'three';
import { captureMenuPose, createMenuPose, drawMenuPose, measureCar, type MenuArc, type MenuPose } from './cinematic-menu-pose.ts';

interface Surface { phase: string; garage: boolean; trackId?: string; vehicle?: string; garagePage?: string; garageSection?: string; effect?: string }
export type CinematicNavigationMove = 'garage' | 'vehicle' | 'track' | 'home' | 'inspect' | 'garage-catalog' | 'paint' | 'effects';
type Ease = 'in-out' | 'out';

/**
 * Directed menu moves (storyboard 13-15, 22). Each starts on the presented camera, travels about
 * the displayed car and settles on the live rig. Arc: orbit rad, lift and dolly in half car lengths.
 */
export const NAVIGATION_MOVES: Readonly<Record<CinematicNavigationMove, { duration: number; ease: Ease } & MenuArc>> = {
  // 13: wrap around the body into the studio rig, easing out wide enough to keep the whole car.
  garage: { duration: 500, ease: 'in-out', orbit: .34, lift: .22, dolly: .38 },
  // 14: a small orbit that carries the eye across the single swapped car.
  vehicle: { duration: 450, ease: 'out', orbit: .14, lift: .04, dolly: .12 },
  // 15: rise and breathe back over the new landmark, then push in as the selection settles.
  track: { duration: 400, ease: 'out', orbit: .05, lift: .42, dolly: .5 },
  // 22: a matched body/road-direction blend into the live Home rig.
  home: { duration: 450, ease: 'out', orbit: .2, lift: .14, dolly: .3 },
  inspect: { duration: 500, ease: 'in-out', orbit: .18, lift: .1, dolly: -.14 },
  'garage-catalog': { duration: 450, ease: 'out', orbit: .12, lift: .1, dolly: .24 },
  // The flank preset is the destination; the arc lifts over the roof line so the finish sweeps.
  paint: { duration: 500, ease: 'in-out', orbit: .1, lift: .18, dolly: .08 },
  effects: { duration: 500, ease: 'in-out', orbit: .1, lift: -.04, dolly: .16 },
};

/** Where a vehicle-mounted effect reads: wheel and body-flow effects low on the side, the rest from the rear. */
export const effectFocus = (effect?: string): 'side' | 'rear' => effect === 'drift-trail' || effect === 'airflow' ? 'side' : 'rear';

const ease = (u: number, kind: Ease) => {
  // Both start at rest, so a retarget continues from the presented pose; 'out' front-loads the travel.
  const t = kind === 'out' ? 1 - (1 - u) ** 1.6 : u;
  return t * t * (3 - 2 * t);
};

function chooseMove(old: Surface | null, next: Surface): CinematicNavigationMove | null {
  if (!old) return null;
  if (old.phase === 'finished') return next.garage ? 'garage' : 'home';
  if (old.phase !== 'ready') return null;
  if (old.garage !== next.garage) return next.garage ? 'garage' : 'home';
  if (next.garage && old.garagePage !== next.garagePage) return next.garagePage === 'studio' ? 'inspect' : 'garage-catalog';
  if (next.garage && old.garageSection !== next.garageSection) {
    return next.garageSection === 'paints' ? 'paint' : next.garageSection === 'effects' ? 'effects' : null;
  }
  if (next.garage && next.garageSection === 'effects' && effectFocus(old.effect) !== effectFocus(next.effect)) return 'effects';
  if (next.garage && next.vehicle && old.vehicle && old.vehicle !== next.vehicle) return 'vehicle';
  return !next.garage && old.trackId !== next.trackId ? 'track' : null;
}

export interface NavigationMoveFrame { name: CinematicNavigationMove; progress: number }

/** No movement in racing; a new surface retargets from the presented pose instead of stacking. */
export function createNavigationMotion() {
  let previous: Surface | null = null, lastNow = -Infinity, fresh = false, measured = false;
  let active: { move: CinematicNavigationMove; since: number } | null = null;
  const presented = createMenuPose(), start = createMenuPose(), car = { halfLength: 0, centre: 0 };
  const frame: NavigationMoveFrame = { name: 'garage', progress: 0 };
  return {
    sample(next: Surface, now: number, enabled: boolean): NavigationMoveFrame | null {
      const old = previous, wasFresh = fresh;
      previous = next;
      fresh = false;
      const before = lastNow;
      lastNow = now;
      if (!enabled || next.phase !== 'ready' || !Number.isFinite(now)) { active = null; return null; }
      const move = chooseMove(old, next);
      if (move) {
        // The change landed after the previous frame; start the clock there (at most one slow frame back).
        active = { move, since: Math.max(before, now - 50) };
        start.position.copy(presented.position);
        start.rotation.copy(presented.rotation);
        start.fov = presented.fov;
        start.valid = wasFresh && presented.valid;
        measured = false;
      } else if (old && next.garage && old.garageSection !== next.garageSection) active = null;
      if (!active) return null;
      const u = Math.max(0, (now - active.since) / NAVIGATION_MOVES[active.move].duration);
      if (u >= 1) { active = null; return null; }
      frame.name = active.move;
      frame.progress = u;
      return frame;
    },
    /** The last recorded pose, read only: the race departure starts from it. */
    get presented(): Readonly<MenuPose> { return presented; },
    /** Record whatever camera is on screen (the finish film too), so the next move starts from it. */
    record(camera: PerspectiveCamera, actor?: Object3D) {
      captureMenuPose(camera, actor, presented);
      fresh = true;
    },
    /** Draw one menu frame: the directed move when active, otherwise the live rig. */
    present<T>(camera: PerspectiveCamera, actor: Object3D | undefined, move: NavigationMoveFrame | null, submit: () => T, hinged = false): T {
      if (!move) {
        const result = submit();
        this.record(camera, actor);
        return result;
      }
      if (!measured) { measureCar(actor, car); measured = true; }
      const arc = NAVIGATION_MOVES[move.name], blend = ease(move.progress, arc.ease);
      // Compact and hinged panes keep the lateral orbit short so the car stays inside the pane.
      const lateral = hinged || camera.aspect < 1 ? .45 : 1;
      const result = drawMenuPose(camera, actor, start, car, arc, blend, Math.sin(Math.PI * blend), lateral, presented, submit);
      fresh = true;
      return result;
    },
  };
}

/** One directed move frame without a recorded start (diagnostics and tests). */
export function drawNavigationMove<T>(camera: PerspectiveCamera, move: NavigationMoveFrame, submit: () => T, actor?: Object3D): T {
  const arc = NAVIGATION_MOVES[move.name], blend = ease(move.progress, arc.ease), car = { halfLength: 0, centre: 0 };
  measureCar(actor, car);
  return drawMenuPose(camera, actor, createMenuPose(), car, arc, blend, Math.sin(Math.PI * blend), camera.aspect < 1 ? .45 : 1, createMenuPose(), submit);
}

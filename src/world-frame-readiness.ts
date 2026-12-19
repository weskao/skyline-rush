import { createWorldCinematicFrames, type WorldCinematicCamera, type OpeningDrawFrame } from './world-cinematic-frames.ts';
import type { CinematicRaceClock } from './cinematic-race-clock.ts';
import { isOpeningRoad } from './cinematic-locations.ts';
import { createCinematicRehearsal } from './cinematic-rehearsal.ts';
import { currentFoldableLayout, foldScenePane } from './foldable-viewport.ts';

export const noGarageCinematicView: NonNullable<WorldCinematicCamera['getGarageView']> = () => null;

export function worldCinematicLayout(canvas: HTMLCanvasElement, getGarageView?: WorldCinematicCamera['getGarageView']): Pick<WorldCinematicCamera, 'getGarageView' | 'getScenePane' | 'reportNavigation'> {
  return {
    getGarageView,
    getScenePane: () => {
      const fold = currentFoldableLayout(), pane = fold && foldScenePane(fold);
      if (pane) return { x: pane.left / window.innerWidth, y: pane.top / window.innerHeight, width: pane.width / window.innerWidth, height: pane.height / window.innerHeight };
    },
    reportNavigation: move => {
      if (move) canvas.dataset.cinematicNavigation = move;
      else delete canvas.dataset.cinematicNavigation;
    },
  };
}

export { createHomeArrivalEffects, createHomeArrivalLayers } from './cinematic-home-arrival.ts';

interface DrawableRace extends CinematicRaceClock { trackId: string }

/** Tracks presented frames. Trial renders may use the same canvas without publishing them. */
export function createWorldFrameReadiness(canvas: HTMLCanvasElement) {
  let loading = true;
  let homeRace: DrawableRace | null = null, homeTrack: string | null = null;
  let gridRace: DrawableRace | null = null;
  canvas.setAttribute('data-frame-loading', '');
  function wait(snapshot = false): false {
    if (!snapshot) {
      if (!loading) {
        canvas.setAttribute('data-frame-loading', '');
        // Announced in the task that hides the view, so a loading cover can replace the bare still before it paints.
        canvas.dispatchEvent(new Event('skyline:frame-wait'));
      }
      loading = true;
    }
    return false;
  }
  return {
    wait,
    invalidate(): void {
      homeRace = null;
      wait();
    },
    presented(race: DrawableRace, trackId: string | null): void {
      if (loading) canvas.removeAttribute('data-frame-loading');
      loading = false;
      if (race.phase === 'ready') {
        if (trackId === null || (homeRace === race && homeTrack === trackId)) return;
        homeRace = race;
        homeTrack = trackId;
        canvas.dispatchEvent(new CustomEvent('skyline:showcase-frame', { detail: trackId }));
      } else if (gridRace !== race) {
        gridRace = race;
        canvas.dispatchEvent(new CustomEvent('skyline:race-grid-frame', { detail: race.trackId }));
      }
    },
    hasRaceFrame: (race: DrawableRace): boolean => gridRace === race,
    racePending: (race: DrawableRace): boolean => gridRace !== race || loading,
  };
}

/** A draw owns counter reset, optional live instrumentation and presentation readiness. */
export function createWorldFrameDraw(
  renderer: Pick<import('three').WebGLRenderer, 'info' | 'getContext'>,
  composer: Pick<import('three/addons/postprocessing/EffectComposer.js').EffectComposer, 'render'>,
  frames: Pick<ReturnType<typeof createWorldFrameReadiness>, 'wait' | 'presented'>,
  deepPerf: { draw(dt: number): void } | null,
  cinematicCamera?: WorldCinematicCamera,
  presentGarage?: () => void,
) {
  const cinematic = cinematicCamera && createWorldCinematicFrames(cinematicCamera);
  function draw(race: DrawableRace, dt: number, snapshot = false, showcaseId: string | null = race.trackId, opening?: OpeningDrawFrame, finishMs?: number | null, preRaceMs?: number | null): boolean {
    renderer.info.reset(); // Exclude shader warmup draws and previous frames from the counters.
    if (cinematic && (!snapshot || opening) && cinematic.needsFrame(race, finishMs)) {
      cinematic(race, () => { if (deepPerf && !snapshot) deepPerf.draw(dt); else composer.render(dt); }, opening, finishMs, preRaceMs, showcaseId);
    } else if (deepPerf && !snapshot) deepPerf.draw(dt);
    else composer.render(dt);
    if (renderer.getContext().isContextLost()) return frames.wait(snapshot);
    if (opening && cinematicCamera) {
      cinematicCamera.canvas.dataset.openingVenue = opening.venue;
      cinematic?.presentOpening(opening);
    }
    if (!snapshot) {
      presentGarage?.();
      frames.presented(race, showcaseId);
    }
    return true;
  }
  const rehearsal = createCinematicRehearsal();
  let onLocation = false, onArrival = false;
  return Object.assign(draw, {
    prepareOpening(race: DrawableRace, snapshot: boolean, now: number) {
      if (snapshot || race.phase !== 'ready') return null;
      const step = cinematic?.openingAt(now);
      if (!step?.location) {
        if (onLocation) {
          rehearsal.clear();
          if (cinematicCamera) delete cinematicCamera.canvas.dataset.openingVenue;
          if (onArrival) cinematicCamera?.onHomeArrivalEnd?.();
        }
        onLocation = onArrival = false;
        return null;
      }
      onLocation = true;
      const { location } = step;
      onArrival = location.venue === 'home';
      return { now: step.now, venue: location.venue, ignition: location.venue === 'garage' && location.ignition, protectHighlights: isOpeningRoad(location) && !!location.protectHighlights, road: rehearsal.road(location), sceneTime: isOpeningRoad(location) ? location.sceneTime : 0, rivals: rehearsal.stagedRivals(location), studio: location.venue === 'garage' ? rehearsal.studio : null };
    },
  });
}

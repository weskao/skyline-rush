import type { PerspectiveCamera } from 'three';
import { preserveCameraView } from './world-photo-view.ts';

interface Surface { phase: string; garage: boolean; trackId?: string; vehicle?: string; garagePage?: string; garageSection?: string }
export type CinematicNavigationMove = 'garage' | 'vehicle' | 'track' | 'home' | 'inspect' | 'garage-catalog' | 'paint' | 'effects';
const MOVES: Record<CinematicNavigationMove, { duration: number; slide: number; dolly: number; yaw: number }> = {
  garage: { duration: 420, slide: -.46, dolly: .78, yaw: -.025 },
  vehicle: { duration: 300, slide: .25, dolly: .2, yaw: .017 },
  track: { duration: 360, slide: .50, dolly: 1.15, yaw: .032 },
  home: { duration: 455, slide: -.32, dolly: .7, yaw: -.026 },
  inspect: { duration: 360, slide: -.22, dolly: .54, yaw: -.027 },
  'garage-catalog': { duration: 320, slide: .25, dolly: .35, yaw: .014 },
  paint: { duration: 300, slide: .36, dolly: .26, yaw: .022 },
  effects: { duration: 340, slide: -.31, dolly: .45, yaw: -.028 },
};

/** No movement in racing, and a new surface replaces the old move instead of stacking. */
export function createNavigationMotion() {
  let previous: Surface | null = null;
  let active: { move: CinematicNavigationMove; since: number } | null = null;
  return {
    sample(next: Surface, now: number, enabled: boolean) {
      const old = previous;
      previous = next;
      if (!enabled || next.phase !== 'ready' || !Number.isFinite(now)) {
        active = null;
        return null;
      }
      const sectionChanged = next.garage && old?.garage && old.garageSection !== next.garageSection;
      const pageChanged = next.garage && old?.garage && old.garagePage !== next.garagePage;
      const move: CinematicNavigationMove | null = !old ? null :
        old.phase === 'finished' ? (next.garage ? 'garage' : 'home') :
        old.phase !== 'ready' ? null :
        old.garage !== next.garage ? (next.garage ? 'garage' : 'home') :
        pageChanged ? (next.garagePage === 'studio' ? 'inspect' : 'garage-catalog') :
        sectionChanged ? (next.garageSection === 'paints' ? 'paint' : next.garageSection === 'effects' ? 'effects' : null) :
        next.garage && !!next.vehicle && !!old.vehicle && old.vehicle !== next.vehicle ? 'vehicle' :
        !next.garage && old.trackId !== next.trackId ? 'track' : null;
      if (move) active = { move, since: now };
      else if (sectionChanged) active = null;
      if (!active) return null;
      const { duration, slide, dolly, yaw } = MOVES[active.move];
      const u = Math.max(0, (now - active.since) / duration);
      if (u >= 1) { active = null; return null; }
      const remaining = (1 - u) ** 3;
      return { name: active.move, slide: slide * remaining, dolly: dolly * remaining, yaw: yaw * remaining };
    },
  };
}

export function drawNavigationMove<T>(
  camera: PerspectiveCamera, move: NonNullable<ReturnType<ReturnType<typeof createNavigationMotion>['sample']>>, submit: () => T,
): T {
  return preserveCameraView(camera, () => {
    const compact = camera.aspect < 1 ? .48 : 1;
    camera.translateX(move.slide * compact);
    camera.translateZ(move.dolly);
    camera.rotateY(move.yaw * compact);
    return submit();
  });
}

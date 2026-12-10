import type { PerspectiveCamera } from 'three';
import { preserveCameraView } from './world-photo-view.ts';

interface Surface { phase: string; garage: boolean; trackId?: string; vehicle?: string }
type Move = 'garage' | 'vehicle' | 'track' | 'home';
const MOVES: Record<Move, { duration: number; slide: number; dolly: number; yaw: number }> = {
  garage: { duration: 420, slide: -.46, dolly: .78, yaw: -.025 },
  vehicle: { duration: 300, slide: .25, dolly: .2, yaw: .017 },
  track: { duration: 360, slide: .50, dolly: 1.15, yaw: .032 },
  home: { duration: 455, slide: -.32, dolly: .7, yaw: -.026 },
};

/** No movement in racing, and a new surface replaces the old move instead of stacking. */
export function createNavigationMotion() {
  let previous: Surface | null = null;
  let active: { move: Move; since: number } | null = null;
  return {
    sample(next: Surface, now: number, enabled: boolean) {
      const old = previous;
      previous = next;
      if (!enabled || next.phase !== 'ready' || !Number.isFinite(now)) {
        active = null;
        return null;
      }
      const move: Move | null = !old ? null :
        old.phase === 'finished' ? 'home' :
        old.phase !== 'ready' ? null :
        old.garage !== next.garage ? (next.garage ? 'garage' : 'home') :
        next.garage && !!next.vehicle && !!old.vehicle && old.vehicle !== next.vehicle ? 'vehicle' :
        !next.garage && old.trackId !== next.trackId ? 'track' : null;
      if (move) active = { move, since: now };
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

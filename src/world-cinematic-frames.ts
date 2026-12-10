import { Quaternion, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import { createCinematicDirector, type CinematicEnd } from './cinematic-director.ts';
import { OPENING, PRE_RACE } from './cinematic-shots.ts';
import { createIgnitionPractical } from './cinematic-lighting.ts';
import { openingLocation } from './cinematic-locations.ts';
import { preRaceCinematicTime, type CinematicRaceClock } from './cinematic-race-clock.ts';

export interface OpeningDrawFrame { now: number; actor?: Object3D; venue: string }

type Controller = ReturnType<typeof createCinematicDirector>;
const initialized = new WeakMap<HTMLCanvasElement, Controller>();

export function beginWorldOpening(canvas: HTMLCanvasElement, now: number, clear: (reason: CinematicEnd) => void): Controller | null {
  const director = initialized.get(canvas);
  if (!director || director.active) return null;
  director.start(OPENING, now, clear);
  return director;
}

export interface WorldCinematicCamera {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  player: Object3D;
  allowRaceMotion: () => boolean;
}

/** The usual World camera remains authoritative and is restored before leaving the actual draw. */
export function createWorldCinematicFrames({ canvas, camera, player, allowRaceMotion }: WorldCinematicCamera) {
  const opening = createCinematicDirector(), grid = createCinematicDirector();
  const practicals = new WeakMap<Object3D, ReturnType<typeof createIgnitionPractical>>();
  const facing = new Vector3(), position = new Vector3(), rotation = new Quaternion();
  initialized.set(canvas, opening);
  function render<T>(director: Controller, time: number, submit: () => T, actor = player): T {
    actor.getWorldPosition(position);
    actor.getWorldQuaternion(rotation);
    facing.set(0, 0, -1).applyQuaternion(rotation);
    return director.draw(time, camera, position, facing, submit);
  }
  function draw<T>(race: CinematicRaceClock, submit: () => T, frame?: OpeningDrawFrame): T {
    if (opening.active) {
      if (race.phase === 'ready') {
        const actor = frame?.actor ?? player;
        let lighting = practicals.get(actor);
        if (!lighting) { lighting = createIgnitionPractical(actor); practicals.set(actor, lighting); }
        const practical = lighting;
        return render(opening, frame?.now ?? performance.now(), () => {
          if (opening.shot !== '01-awakening') practical.clear();
          return practical.draw(opening.shot, opening.progress, submit);
        }, actor);
      }
      opening.stop('cancel');
    }
    practicals.get(player)?.clear();
    const time = preRaceCinematicTime(race, race.phase === 'countdown' && allowRaceMotion());
    if (time === null) {
      if (grid.active) grid.stop('cancel');
      return submit();
    }
    if (!grid.active) grid.start(PRE_RACE, 0, () => {});
    return render(grid, time, submit);
  }
  return Object.assign(draw, {
    locationAt(now: number) {
      const time = opening.elapsedAt(now);
      return time === null ? null : openingLocation(time);
    },
  });
}

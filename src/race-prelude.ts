import { PRE_RACE } from './cinematic-shots.ts';
import { skipsCountdown } from './frame-pacing.ts';
import type { CinematicRaceClock } from './cinematic-race-clock.ts';

const sequenceMs = PRE_RACE.reduce((total, shot) => total + shot.ms, 0);
const maxWallMs = 7_500;
export const RACE_PRELUDE_SKIP_KEY = 'skyline-rush-skip-race-prelude-v1';

/** Hold the grid without writing countdown, physics, or the result. */
export function createRacePrelude() {
  let last: CinematicRaceClock | null = null;
  let selected = false, done = false, active = false, hold = false;
  let filmMs = 0, wallMs = 0;
  return {
    get hold() { return hold; },
    skip() { if (active) done = true; },
    frame(race: CinematicRaceClock, dt: number, allow: boolean, waiting: boolean): number | null {
      if (last !== race || race.phase === 'ready') {
        last = race; selected = done = active = false;
        filmMs = wallMs = 0;
      }
      hold = false;
      if (race.phase !== 'countdown') {
        if (active) { active = false; done = true; }
        return null;
      }
      if (!selected) {
        selected = true;
        done = !allow || skipsCountdown(race);
      }
      if (active && (done || !allow)) {
        active = false; done = hold = true;
        return null;
      }
      if (done) return null;
      // The frame that warms the grid is already the film's first frame; its clock starts once that frame is on screen.
      if (waiting && !active) return 0;
      hold = true;
      if (!active) { active = true; return 0; }
      const step = Number.isFinite(dt) ? Math.max(0, dt) * 1000 : 0;
      filmMs += Math.min(380, step);
      wallMs += step;
      if (filmMs >= sequenceMs || wallMs >= maxWallMs) {
        active = false; done = true;
        return null;
      }
      return filmMs;
    },
  };
}

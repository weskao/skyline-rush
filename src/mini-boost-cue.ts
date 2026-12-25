// When the mini-boost start cue (mini-boost-streaks.js) plays. Every source records `car.miniBoostEvent`
// through `grantMiniBoost` (drive-rules.ts); the cue plays once per boost, never once per refresh.
import { SIM_STEP } from './frame-pacing.ts';

export const MINI_BOOST_STREAK_LIFE = 0.8; // s, one play

export interface MiniBoostEvent { time: number; tier: number }
export interface MiniBoostCar { miniBoost: number; miniBoostEvent?: MiniBoostEvent | null; braking?: boolean }
export interface MiniBoostCue { event: MiniBoostEvent | null; boost: number; age: number; tier: number; startedAt: number }

export const createMiniBoostCue = (): MiniBoostCue => ({ event: null, boost: 0, age: Infinity, tier: 0, startedAt: -Infinity });

/** Ages from the authoritative race clock, not capped render dt. A new event starts a play when the boost was
 * empty or the previous play had ended at the event's timestamp, even if the next paint was delayed. Braking
 * cancels a mini-boost (game.js), so it never starts one. `armed`: the player is racing. */
export function stepMiniBoostCue(cue: MiniBoostCue, car: MiniBoostCar, raceElapsed: number, armed: boolean): boolean {
  const event = car.miniBoostEvent ?? null;
  const start = armed && event !== null && event !== cue.event && !car.braking &&
    (cue.boost <= 0 || event.time - cue.startedAt >= MINI_BOOST_STREAK_LIFE - 1e-9);
  cue.event = event;
  cue.boost = car.miniBoost;
  if (start && event) { cue.startedAt = event.time; cue.tier = event.tier; }
  cue.age = Math.max(SIM_STEP, raceElapsed - cue.startedAt); // show the grant frame, expire against race time
  return start;
}

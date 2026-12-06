import { TOKYO_TRAIN, tokyoRailLateral } from './tokyo-layout.ts';
import { tokyoTrainState, type TokyoTrainState } from './tokyo-train-motion.ts';

// How loud the Tokyo deck train is from where the car is: by the true 3D distance to the nearest point of its body.
// Reads race state only (no simulation); no allocation per call.
/** Metres from the body beyond which the train is silent. */
export const TRAIN_AUDIO_RANGE = 260;
/** Metres from the body at which it is at full level. */
export const TRAIN_AUDIO_NEAR = 8;
// A point just above the deck top (the cab roofline), the height the car's centre is measured against.
const BODY_MID = TOKYO_TRAIN.height + 1.8;

interface Heard { trackId: string; endless?: unknown; layoutSeed: number; elapsed: number; phase: string; player: { distance: number; x: number; altitude: number } }
const scratch: TokyoTrainState = { head: 0, tail: 0, speed: 0 };

/** Train loudness 0..1: 0 with no pass on the line, off Tokyo, in Endless or unless racing; else smoothstep 260 m to 8 m. */
export function tokyoTrainLoudness(race: Heard): number {
  if (race.trackId !== 'tokyo' || race.endless || race.phase !== 'racing') return 0;
  const state = tokyoTrainState(race.layoutSeed, race.elapsed, scratch);
  if (!state) return 0;
  const car = race.player, low = Math.min(state.head, state.tail), high = Math.max(state.head, state.tail);
  // shortcut: the nearest body point is the car's road distance clamped to the body; on the run-on's curve the true
  // nearest point differs by a few metres, far below what the ear tells apart.
  const at = Math.min(high, Math.max(low, car.distance));
  const along = car.distance - at, side = car.x - tokyoRailLateral(at), up = car.altitude - BODY_MID;
  const t = (TRAIN_AUDIO_RANGE - Math.sqrt(along * along + side * side + up * up)) / (TRAIN_AUDIO_RANGE - TRAIN_AUDIO_NEAR);
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}

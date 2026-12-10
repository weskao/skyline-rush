import { TOKYO_TRAIN, tokyoRailLateral } from './tokyo-layout.ts';
import { tokyoTrainState, type TokyoTrainState } from './tokyo-train-motion.ts';
import { tokyoLineTrainCentre, tokyoLineTrainDrift, tokyoRailBridges } from './tokyo-rail-bridge.ts';

// How loud Tokyo's trains are from where the car is: by the true 3D distance to the nearest point of the nearest
// body, the deck train's or a bridged line's (tokyo-rail-bridge.ts).
// Reads race state only (no simulation); no allocation per call.
/** Metres from the body beyond which the train is silent. */
export const TRAIN_AUDIO_RANGE = 260;
/** Metres from the body at which it is at full level. */
export const TRAIN_AUDIO_NEAR = 8;
// A point just above the deck top (the cab roofline), the height the car's centre is measured against.
const BODY_MID = TOKYO_TRAIN.height + 1.8;

interface Heard { trackId: string; endless?: unknown; layoutSeed: number; elapsed: number; phase: string; player: { distance: number; x: number; altitude: number; speed?: number } }
const scratch: TokyoTrainState = { head: 0, tail: 0, speed: 0 };

export interface TrainAudioState { gain: number; pan: number; rate: number; cutoff: number; speed: number }
export const createTrainAudioState = (): TrainAudioState => ({ gain: 0, pan: 0, rate: 1, cutoff: 500, speed: 0 });
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const mix = createTrainAudioState();

/** Train loudness 0..1: 0 with no pass on any line near, off Tokyo, in Endless or unless racing; else the squared ramp from 260 m to 8 m. */
export function tokyoTrainLoudness(race: Heard): number {
  return tokyoTrainAudioState(race, mix).gain;
}

export function tokyoTrainAudioState(race: Heard, out: TrainAudioState): TrainAudioState {
  out.gain = out.pan = out.speed = 0; out.rate = 1; out.cutoff = 500;
  if (race.trackId !== 'tokyo' || race.endless || race.phase !== 'racing') return out;
  const state = tokyoTrainState(race.layoutSeed, race.elapsed, scratch), car = race.player;
  let nearest = TRAIN_AUDIO_RANGE, dx = 0, dz = 0, vx = 0, vz = 0;
  const carSpeed = car.speed ?? 0;
  if (state) {
    const low = Math.min(state.head, state.tail), high = Math.max(state.head, state.tail);
    // shortcut: the nearest body point is the car's road distance clamped to the body; on the run-on's curve the true
    // nearest point differs by a few metres, far below what the ear tells apart.
    const at = Math.min(high, Math.max(low, car.distance));
    const along = car.distance - at, side = car.x - tokyoRailLateral(at), up = car.altitude - BODY_MID;
    const d = Math.hypot(along, side, up);
    if (d < nearest) { nearest = d; dx = -side; dz = -along; vx = 0; vz = state.speed; }
  }
  // A line train crosses the road at one station: its body is a lateral span at the line's deck height.
  for (const row of tokyoRailBridges()) {
    const along = car.distance - row.at;
    if (along <= -nearest) break; // sorted by station: every later line is farther still
    if (along >= nearest) continue;
    const centre = tokyoLineTrainCentre(row, race.layoutSeed, race.elapsed);
    if (centre !== centre) continue;
    const side = car.x - Math.min(centre + row.half, Math.max(centre - row.half, car.x)), up = car.altitude - (row.height + row.tall / 2);
    const d = Math.hypot(along, side, up);
    if (d < nearest) { nearest = d; dx = -side; dz = -along; vx = tokyoLineTrainDrift(row, race.layoutSeed); vz = 0; }
  }
  const t = (TRAIN_AUDIO_RANGE - nearest) / (TRAIN_AUDIO_RANGE - TRAIN_AUDIO_NEAR);
  // Squared, not smoothstep: smoothstep is flat at the near end (8 m to 40 m differed by 0.4 dB), so a train a few tens
  // of metres off sounded as loud as one beside the car. Squared gives about 2, 8 and 17 dB down at 40, 100 and 200 m.
  out.gain = t <= 0 ? 0 : t >= 1 ? 1 : t * t;
  if (!out.gain) return out;
  // Radial relative velocity: approaching raises pitch, receding lowers it.
  const radial = (dx * vx + dz * (vz - carSpeed)) / Math.max(1, nearest);
  out.rate = clamp(343 / (343 + radial), .75, 1.3);
  out.pan = clamp(dx / Math.max(12, nearest), -.9, .9);
  out.speed = Math.hypot(vx, vz);
  // The high-frequency wheel/rail texture is lost first with distance.
  out.cutoff = 500 + 3400 * clamp(1 - nearest / TRAIN_AUDIO_RANGE, 0, 1) ** 2;
  return out;
}

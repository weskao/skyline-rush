import { TOKYO_BRANCH_LANE, TOKYO_SHORTCUTS } from './tokyo-shortcuts.ts';
import { ROAD_LIMIT } from './game.js';
import { raceTrack } from './race-tracks.ts';
import { isCourseRuntime } from './course-runtimes.ts';
import { CIRCUIT_ID, circuitLaps } from './circuit-track.ts';

export type GhostSample = [distance: number, x: number, altitude: number, branch?: number];
export interface GhostRun { time: number; samples: GhostSample[] }
export interface GhostRace {
  phase: string; elapsed: number;
  player: { distance: number; x: number; altitude: number; tokyoShortcut?: string };
}

export const GHOST_RATE = 10; // samples per second of race time

const round = (value: number): number => Math.round(value * 100) / 100;

// The pose after the previous step, per trace; a new trace (array) starts fresh, so it never needs clearing.
const previousPose = new WeakMap<GhostSample[], [elapsed: number, distance: number, x: number, altitude: number, shortcut?: string]>();

// Call after every stepRace; sample k is [distance, x, altitude] at race time k / GHOST_RATE, interpolated
// between physics steps so a step landing just past k / GHOST_RATE does not skew a fast jump.
export function recordGhost(samples: GhostSample[], race: GhostRace): void {
  const car = race.player, previous = previousPose.get(samples);
  while (race.phase === 'racing' && race.elapsed >= samples.length / GHOST_RATE) {
    const span = previous ? race.elapsed - previous[0] : 0;
    const t = span > 0 ? Math.max(0, (samples.length / GHOST_RATE - previous![0]) / span) : 1;
    const at = (from: number, to: number): number => round(from + (to - from) * t) || 0; // no -0: JSON saves it as 0
    const distance = previous && t < 1 ? at(previous[1], car.distance) : round(car.distance);
    const branch = TOKYO_SHORTCUTS.findIndex(b =>
      (b.id === car.tokyoShortcut || b.id === previous?.[4]) && distance >= b.from && distance < b.to);
    const lane = branch >= 0 ? TOKYO_BRANCH_LANE : 0;
    const across = car.x + (car.tokyoShortcut ? TOKYO_BRANCH_LANE : 0);
    const before = previous ? previous[2] + (previous[4] ? TOKYO_BRANCH_LANE : 0) : across;
    const sample: GhostSample = [distance, at(before, across) - lane,
      previous && t < 1 ? at(previous[3], car.altitude) : round(car.altitude)];
    if (branch >= 0) sample[3] = branch + 1;
    samples.push(sample);
  }
  previousPose.set(samples, [race.elapsed, car.distance, car.x, car.altitude, car.tokyoShortcut]);
}

// A saved ghost is untrusted: it must be a complete, physically possible run of this track. A graph-runtime course has
// no Ghost (Q4): its (distance, x) samples cannot replay a branching route.
export function validGhost(ghost: unknown, trackId: string, config?: unknown): ghost is GhostRun {
  if (isCourseRuntime(trackId)) return false;
  const track = raceTrack(trackId);
  const laps = trackId === CIRCUIT_ID ? circuitLaps(config) : 1;
  if (!laps) return false;
  const length = (track?.length ?? 0) * laps;
  if (!track || !ghost || typeof ghost !== 'object') return false;
  const payload = ghost as Partial<GhostRun>;
  if (typeof payload.time !== 'number' || !Number.isFinite(payload.time) || payload.time <= 0 || !Array.isArray(payload.samples)) return false;
  const { samples } = payload;
  if (Math.abs(samples.length - (Math.floor(payload.time * GHOST_RATE) + 1)) > 1) return false;
  let previous = 0;
  for (const sample of samples) {
    if (!Array.isArray(sample) || (sample.length !== 3 && sample.length !== 4) || !sample.every(Number.isFinite)) return false;
    const [distance, x, altitude, branch] = sample;
    if (branch !== undefined) {
      const route = TOKYO_SHORTCUTS[branch - 1];
      if (trackId !== 'tokyo' || !route || distance < route.from || distance >= route.to) return false;
    }
    if (trackId === CIRCUIT_ID && distance - previous > 14.01) return false;
    if (distance < previous || distance > length || Math.abs(x) > ROAD_LIMIT || altitude < 0 || altitude > 12) return false;
    previous = distance;
  }
  return previous >= length - 15; // the last sample is at most 0.1 s short of the line
}

// shortcut: holds the last sample (≤ 0.1 s before the line) after it, upgrade if the finish pose matters
export function ghostAt(ghost: GhostRun, time: number): { distance: number; x: number; altitude: number; tokyoShortcut?: string } {
  const { samples } = ghost;
  const position = Math.max(0, Math.min(samples.length - 1, time * GHOST_RATE));
  const low = Math.floor(position), high = Math.min(low + 1, samples.length - 1), t = position - low;
  const [d0, x0, a0, b0] = samples[low], [d1, x1, a1, b1] = samples[high];
  const distance = d0 + (d1 - d0) * t, branch = b0 || b1;
  const route = branch && TOKYO_SHORTCUTS[branch - 1];
  const inside = route && distance >= route.from && distance < route.to;
  const before = x0 + (b0 ? TOKYO_BRANCH_LANE : 0), after = x1 + (b1 ? TOKYO_BRANCH_LANE : 0);
  return { ...(inside ? { tokyoShortcut: route.id } : {}), distance,
    x: before + (after - before) * t - (inside ? TOKYO_BRANCH_LANE : 0), altitude: a0 + (a1 - a0) * t };
}

import type { TrackConfig } from './game-types.ts';
import type { Vec3 } from './sky-track.ts';

export const CIRCUIT_ID = 'harbor-circuit';
export const CIRCUIT_LENGTH = 2000;
export const CIRCUIT_RADIUS = CIRCUIT_LENGTH / (2 * Math.PI);
export const CIRCUIT_HALF_WIDTH = 12;
// Keep the landmark in the shared portrait chase shot, well outside the road.
export const CIRCUIT_BEACON = Object.freeze({ at: 150, offset: 120, scale: 2.5 });
export const CIRCUIT_TRACK: TrackConfig & { topology: 'circuit'; topologyVersion: 1 } = {
  name: 'Harbor Circuit', length: CIRCUIT_LENGTH, trafficDensity: 0, seed: 11011,
  sections: [], topology: 'circuit', topologyVersion: 1, layoutVersion: 4, openingNitroRings: 1, // every lap opens on a nitro ring: first NITRO came late
};
export const circuitDistance = (distance: number): number => Number.isFinite(distance) ? ((distance % CIRCUIT_LENGTH) + CIRCUIT_LENGTH) % CIRCUIT_LENGTH : 0;
// Signed physical separation, independent of lap count; standings keep unwrapped distance.
export function physicalGap(trackId: string, from: number, to: number): number {
  const gap = to - from;
  return trackId === CIRCUIT_ID ? circuitDistance(gap + CIRCUIT_LENGTH / 2) - CIRCUIT_LENGTH / 2 : gap;
}
const pointX = (cos: number) => CIRCUIT_RADIUS * (1 - cos);
const pointZ = (sin: number) => -CIRCUIT_RADIUS * sin;

export function circuitFrame(distance: number) {
  const angle = circuitDistance(distance) / CIRCUIT_RADIUS;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  return {
    point: { x: pointX(cos), y: 0, z: pointZ(sin) },
    forward: [sin, 0, -cos] as Vec3,
    right: [cos, 0, sin] as Vec3,
    up: [0, 1, 0] as Vec3,
  };
}

/** Position-only path for render callers; reuse the destination without building two frames. */
export function writeCircuitLocalPosition(distance: number, lateral: number, altitude: number, origin: number, out: Vec3): Vec3 {
  const angle = circuitDistance(distance) / CIRCUIT_RADIUS;
  const home = circuitDistance(origin) / CIRCUIT_RADIUS;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  // Retain the frame projection's operation order and zero products (including signed zero and NaN).
  out[0] = pointX(cos) - pointX(Math.cos(home)) + cos * lateral + 0 * altitude;
  out[1] = 0 + 0 * lateral + 1 * altitude;
  out[2] = pointZ(sin) - pointZ(Math.sin(home)) + sin * lateral + 0 * altitude;
  return out;
}

export function circuitLaps(config: unknown): number | null {
  if (!config || typeof config !== 'object') return null;
  const rules = config as Record<string, unknown>;
  return rules.mode === 'circuit' && rules.topologyVersion === 1 && [1, 3, 5].includes(rules.laps as number) ? rules.laps as number : null;
}

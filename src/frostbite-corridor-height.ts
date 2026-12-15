import { FROSTBITE_TRACK, frostbiteFrame } from './courses/frostbite-race.ts';
import { ridgeNoise, smooth } from './upcoming-scenes/frostbite-terrain.ts';

export const ROAD_HALF = 12, RUNOFF = 1500, LENGTH = FROSTBITE_TRACK.length;

// Visual only: the road runs straight on past FINISH for the whole view (race frames clamp; rules/road-runout.md).
const END = frostbiteFrame(LENGTH);
export function frameAt(s: number) {
  if (s <= LENGTH) return frostbiteFrame(s);
  const k = s - LENGTH, f = END.forward;
  return { ...END, point: { x: END.point.x + f[0] * k, y: END.point.y + f[1] * k, z: END.point.z + f[2] * k } };
}

/** Canyon floor follows the nearest road (inverse-distance blend), walls rise once 24 m clear of any road edge. */
export function createCorridorHeight() {
  const BUCKET = 120, buckets = new Map<string, number[]>();
  const key = (x: number, z: number): string => Math.floor(x / BUCKET) + ',' + Math.floor(z / BUCKET);
  for (let s = 0; s <= LENGTH + RUNOFF; s += 8) {
    const p = frameAt(s).point, k = key(p.x, p.z);
    (buckets.get(k) ?? buckets.set(k, []).get(k)!).push(p.x, p.y, p.z);
  }
  return function height(x: number, z: number, fallbackY = 0): number {
    let nearest = Infinity, weight = 0, sum = 0;
    const cx = Math.floor(x / BUCKET), cz = Math.floor(z / BUCKET);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = buckets.get((cx + i) + ',' + (cz + j));
      if (list) for (let n = 0; n < list.length; n += 3) {
        const d = Math.hypot(x - list[n], z - list[n + 2]), w = 1 / (d ** 4 + 1);
        nearest = Math.min(nearest, d); weight += w; sum += w * list[n + 1];
      }
    }
    // Flat floor while a 24 m terrain cell can still touch the road (12 + 24·√2 < 48 m), then walls.
    const floor = (weight ? sum / weight : fallbackY) - .55, edge = Math.min(nearest, BUCKET) - ROAD_HALF;
    // shortcut: road distance is capped at BUCKET, so walls plateau beyond ~120 m; widen BUCKET for far ridges.
    return floor + smooth(36, 115, edge) * (34 + 18 * ridgeNoise(x * .7, z * .7))
      + smooth(110, 300, edge) * (60 + 30 * ridgeNoise(z * .3, x * .3));
  };
}


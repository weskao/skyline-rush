import { Color } from 'three';
import { dressMonsoonEntry } from './monsoon-entry-dressing.ts';

type Point = [number, number, number];
type Bar = readonly [u0: number, u1: number, v0: number, v1: number];
// dressMonsoonEntry writes 24 vertices a stone; the fourth quad is the road face, wound foot, foot, top, top.
const STONE = 24, ROAD_FACE = 12, PLAIN_GROUP = 200;
// Fractions of the carved field: a broken fret, offset courses and a worn guardian mask.
const MOTIFS: readonly (readonly Bar[])[] = [
  [[0, .15, 0, 1], [.15, 1, .84, 1], [.85, 1, .18, .84], [.36, .85, .18, .35]],
  [[0, 1, .85, 1], [0, .70, .57, .72], [.30, 1, .29, .44], [0, 1, 0, .15]],
  [[.04, .96, .80, 1], [.10, .40, .46, .67], [.60, .90, .46, .67], [.24, .76, .05, .25]],
];
const BOSSES: readonly Bar[] = [[.06, .26, .2, .8], [.40, .62, .2, .8], [.76, .95, .2, .8]];
const RAISE = .15;
export const BEVEL = .055;
// The road face is mostly in shade, so lichen-pale stone carries the pattern; the lit upper bevel stays mossy.
const face = new Color('#a3ae97'), wornTop = new Color('#b1b99c'), mossy = new Color('#5f6b49'), edge = new Color('#2f3c33');

/** One worn raised bar: four bevels round a flat face, on the surface that `at(u, v, raise)` describes. */
export function raisedBar(at: (u: number, v: number, raise: number) => Point,
  [u0, u1, w0, w1]: Bar, du: number, dv: number) {
  const seat = [at(u0, w0, 0), at(u1, w0, 0), at(u1, w1, 0), at(u0, w1, 0)];
  const proud = [at(u0 + du, w0 + dv, RAISE), at(u1 - du, w0 + dv, RAISE),
    at(u1 - du, w1 - dv, RAISE), at(u0 + du, w1 - dv, RAISE)];
  const bevels = seat.map((_, j) => ({ points: [seat[j]!, seat[(j + 1) % 4]!, proud[(j + 1) % 4]!, proud[j]!],
    low: j === 2 ? mossy : edge, high: j === 2 ? mossy : edge }));
  return [...bevels, { points: proud, low: face, high: wornTop }];
}

/** Raised, weathered carving on the road face of the entry stones that have no engraved lintel.
 * Appended after the near-detail cut of the opaque bank, so Low and distant chunks do not submit it. */
export function appendMonsoonEntryRelief(from: number, to: number, side: -1 | 1,
  xyz: number[], rgb: number[], indices: number[]) {
  const ranges: { station: number; firstVertex: number; vertices: number; firstFace: number; faces: number }[] = [];
  for (let s = Math.ceil(from / 92) * 92; s < to; s += 92) {
    const stones: number[] = [];
    dressMonsoonEntry(s, s + 1, side, stones, [], []);
    if (stones.length !== PLAIN_GROUP * 3) continue; // no ruin here, or its lintel is engraved
    const key = s / 92, firstVertex = xyz.length / 3, firstFace = indices.length / 3;
    for (let slab = 0; slab < 3; slab++) {
      const corner = (i: number) => stones.slice((slab * STONE + ROAD_FACE + i) * 3).slice(0, 3) as Point;
      const [a, b, c, d] = [corner(0), corner(1), corner(2), corner(3)];
      const run = Math.hypot(b[0] - a[0], b[2] - a[2]), rise = d[1] - a[1];
      const out = [side * (a[2] - b[2]) / run, 0, side * (b[0] - a[0]) / run]; // level, toward the road
      const at = (u: number, v: number, raise: number) => a.map((_, i) => (a[i]! + (b[i]! - a[i]!) * u) * (1 - v)
        + (d[i]! + (c[i]! - d[i]!) * u) * v + out[i]! * raise) as Point;
      const quad = (points: Point[], low: Color, high = low) => {
        const n = xyz.length / 3;
        points.forEach((p, i) => { const tint = i < 2 ? low : high; xyz.push(...p); rgb.push(tint.r, tint.g, tint.b); });
        if (side > 0) indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
        else indices.push(n, n + 2, n + 1, n, n + 3, n + 2); // the left bank mirrors the stone
      };
      // The uprights show only their upper part above the bank; the capstone is a shallow band.
      const upright = slab < 2, [v0, v1] = upright ? [.50, .91] : [.12, .88];
      for (const [i, [l, r, lo, hi]] of (upright ? MOTIFS[(key + slab) % 3]! : BOSSES).entries()) {
        const chip = .12 * (r - l) * Math.sin(key * 2.3 + slab * 1.7 + i * 2.1) ** 2;
        const u0 = .08 + .84 * l, u1 = .08 + .84 * (r - chip);
        const w0 = v0 + (v1 - v0) * lo, w1 = v0 + (v1 - v0) * hi;
        const du = BEVEL / run, dv = BEVEL / rise;
        for (const { points, low, high } of raisedBar(at, [u0, u1, w0, w1], du, dv)) quad(points, low, high);
      }
    }
    ranges.push({ station: s, firstVertex, vertices: xyz.length / 3 - firstVertex,
      firstFace, faces: indices.length / 3 - firstFace });
  }
  return ranges;
}

import type { Color, Vector3 } from 'three';

type Tri = (a: Vector3, b: Vector3, c: Vector3, color: Color) => void;
type At = (s: number, lateral: number, height: number) => Vector3;

export const GALLERY_ROOF_END = 1760;
const START = 960, ROW = 20;
/** Across the road in metres, with the arch each strip adds over the lowest point. */
const ACROSS: readonly (readonly [number, number])[] = [[-35, 0], [-24, 2.6], [-13, 1.2], [-2, 3.1], [9, 1.7], [18, .5], [27, -.6]];
// A car flies at 12 m with the chase eye about 4 m over it; the lanes stay open to 30 m.
const LOWEST = 31;
const grain = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

/** Stepped basalt slabs over the whole gallery, closed down the cold bank behind the strata and open to the lava.
 * Every slab hangs at its own height, so its near edge reads as a broken ledge from the road. */
export function addVolcanicGalleryRoof(from: number, to: number, at: At, tri: Tri, stone: readonly [Color, Color, Color]): void {
  const end = Math.min(to, GALLERY_ROOF_END);
  // Two slabs that meet at one height leave no ledge there, only a side without length.
  const solid = (a: Vector3, b: Vector3, c: Vector3, color: Color) => { if (!a.equals(b) && !b.equals(c) && !a.equals(c)) tri(a, b, c, color); };
  const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, color: Color) => { solid(a, b, c, color); solid(b, d, c, color); };
  const slab = (row: number, k: number, far: number) =>
    LOWEST + ACROSS[k]![1] + grain(row * 7) * 2.4 + grain(row * 13 + k * 5) * 1.5 + far * (1.1 + grain(row * 3 + k));
  for (let s = from; s < end; s += ROW) {
    const row = s / ROW, next = s + ROW;
    for (let k = 0; k < ACROSS.length - 1; k++) {
      const x = ACROSS[k]![0], z = ACROSS[k + 1]![0], tone = stone[Math.floor(grain(row * 17 + k * 3) * 3)]!;
      const near = [at(s, x, slab(row, k, 0)), at(s, z, slab(row, k + 1, 0))] as const;
      quad(near[0], at(next, x, slab(row, k, 1)), near[1], at(next, z, slab(row, k + 1, 1)), tone);
      // The ledge back up to the slab before it; the first one is the brow of the portal.
      const lip = (j: number) => s === START ? 37 + grain(j * 11) * 7 : Math.max(slab(row - 1, j, 1), slab(row, j, 0));
      quad(near[0], near[1], at(s, x, lip(k)), at(s, z, lip(k + 1)), stone[(row + k) % 2]!);
    }
    const left = ACROSS[0]![0], right = ACROSS[ACROSS.length - 1]!;
    quad(at(s, left - 1, -9), at(next, left - 1, -9), at(s, left, 42), at(next, left, 42), stone[0]);
    quad(at(s, right[0], slab(row, ACROSS.length - 1, 0)), at(next, right[0], slab(row, ACROSS.length - 1, 1)),
      at(s, right[0] + 2, 39), at(next, right[0] + 2, 39), stone[1]);
  }
}

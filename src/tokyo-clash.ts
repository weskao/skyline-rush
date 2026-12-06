import { Object3D, Vector3 } from 'three';
import { TOKYO_BANDS, TOKYO_FOOTPRINTS } from './tokyo-footprints.ts';
import { createTokyoPlacer } from './tokyo-placement.ts';
import type { TokyoPlacement } from './tokyo-layout.ts';

/** A vertical prism in world space: plan quad corners (xs, zs) between heights y0 and y1, with its plan bounds. */
export interface Slab { y0: number; y1: number; xs: number[]; zs: number[]; x0: number; x1: number; z0: number; z1: number }
/** Local box [minX, minY, minZ, maxX, maxY, maxZ] of a piece at scale 1. */
export type LocalBox = readonly [number, number, number, number, number, number];
type Bounds = { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } };
/** Neighbours may touch or overlap by up to 5 cm (a seam at a shared kerb line), never more. */
export const TOKYO_CLASH_TOLERANCE = .05;
const FLOOR = TOKYO_BANDS[0][0]; // paving, slabs and forecourts below it may meet

/** The banded plan footprint of a streamed Tokyo kit piece, as local boxes. */
export function footprintBoxes(piece: string): LocalBox[] {
  const bands = TOKYO_FOOTPRINTS[piece];
  if (!bands) throw Error('No Tokyo footprint for ' + piece);
  return bands.flatMap((box, band) => box ? [[box[0], TOKYO_BANDS[band]![0], box[1], box[2], TOKYO_BANDS[band]![1], box[3]] as const] : []);
}

/** Procedural kit part boxes above the paving, as local boxes. */
export const partBoxes = (parts: readonly Bounds[]): LocalBox[] => parts.filter(b => b.max.y > FLOOR)
  .map(b => [b.min.x, Math.max(FLOOR, b.min.y), b.min.z, b.max.x, b.max.y, b.max.z] as const);

const place = createTokyoPlacer(), dummy = new Object3D(), v = new Vector3();
/** World slabs of local boxes placed as a Tokyo placement (the streamed props use the same road-frame basis). */
export function placedSlabs(item: Omit<TokyoPlacement, 'piece'>, boxes: readonly LocalBox[]): Slab[] {
  place(dummy, item);
  return boxes.map(([ax, ay, az, bx, by, bz]) => {
    const xs: number[] = [], zs: number[] = [];
    let y0 = Infinity, y1 = -Infinity;
    for (const [x, z] of [[ax, az], [bx, az], [bx, bz], [ax, bz]] as const) {
      for (const y of [ay, by]) {
        v.set(x, y, z).applyMatrix4(dummy.matrix);
        y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      xs.push(v.x); zs.push(v.z);
    }
    return { y0, y1, xs, zs, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  });
}

// Separating-axis overlap of two plan quads along each edge normal; 0 when some axis separates them.
function depth(a: Slab, b: Slab): number {
  if (a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0) return 0;
  if (Math.min(a.y1, b.y1) <= Math.max(a.y0, b.y0)) return 0;
  let best = Infinity;
  for (const s of [a, b]) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      let nx = s.zs[j]! - s.zs[i]!, nz = s.xs[i]! - s.xs[j]!;
      const length = Math.hypot(nx, nz);
      if (!length) continue;
      nx /= length; nz /= length;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (let k = 0; k < 4; k++) {
        const p = a.xs[k]! * nx + a.zs[k]! * nz, q = b.xs[k]! * nx + b.zs[k]! * nz;
        a0 = Math.min(a0, p); a1 = Math.max(a1, p); b0 = Math.min(b0, q); b1 = Math.max(b1, q);
      }
      const overlap = Math.min(a1, b1) - Math.max(a0, b0);
      if (overlap <= 0) return 0;
      best = Math.min(best, overlap);
    }
  }
  return best;
}

function bounds(slabs: readonly Slab[]): [number, number, number, number] {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of slabs) { x0 = Math.min(x0, s.x0); x1 = Math.max(x1, s.x1); z0 = Math.min(z0, s.z0); z1 = Math.max(z1, s.z1); }
  return [x0, x1, z0, z1];
}
/** Deepest plan overlap between two slab sets at a shared height; 0 when they are apart or only stacked. */
export function clashDepth(a: readonly Slab[], b: readonly Slab[]): number {
  // Most pairs are far apart: one pass over each set's plan bounds skips the |a|·|b| slab pairs.
  const ba = bounds(a), bb = bounds(b);
  if (ba[1] <= bb[0] || bb[1] <= ba[0] || ba[3] <= bb[2] || bb[3] <= ba[2]) return 0;
  let worst = 0;
  for (const p of a) for (const q of b) worst = Math.max(worst, depth(p, q));
  return worst;
}

/** A plan grid of slab sets, so a clash check reads only its neighbours. */
export function createClashIndex<T>(cell = 32) {
  const cells = new Map<string, { slabs: Slab[]; owner: T }[]>();
  const keys = (slabs: readonly Slab[]) => {
    const out = new Set<string>();
    for (const s of slabs) {
      for (let x = Math.floor(s.x0 / cell); x <= Math.floor(s.x1 / cell); x++) {
        for (let z = Math.floor(s.z0 / cell); z <= Math.floor(s.z1 / cell); z++) out.add(x + ',' + z);
      }
    }
    return out;
  };
  return {
    add(slabs: Slab[], owner: T): void {
      const entry = { slabs, owner };
      for (const key of keys(slabs)) (cells.get(key) ?? cells.set(key, []).get(key)!).push(entry);
    },
    /** The first indexed owner overlapping these slabs past the tolerance, if any. */
    clash(slabs: readonly Slab[], ignore?: (owner: T) => boolean): T | undefined {
      const seen = new Set<object>();
      for (const key of keys(slabs)) {
        for (const entry of cells.get(key) ?? []) {
          if (seen.has(entry)) continue;
          seen.add(entry);
          if (ignore?.(entry.owner)) continue;
          if (clashDepth(slabs, entry.slabs) > TOKYO_CLASH_TOLERANCE) return entry.owner;
        }
      }
      return undefined;
    },
  };
}

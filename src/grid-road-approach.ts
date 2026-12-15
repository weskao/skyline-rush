import { BufferAttribute, type BufferGeometry } from 'three';
import { ROAD_UV_METRES } from './geometry.ts';

type Vec3 = readonly [number, number, number];
interface Frame { point: { x: number; y: number; z: number }; forward: Vec3; right: Vec3; up: Vec3 }

/** Only the mesh extends backward. The route, grid, timer, and collision still begin at zero. */
export const GRID_APPROACH_METRES = 144;
export function gridApproachFrame<T extends Frame>(grid: T, distance: number): T {
  const { point, forward } = grid;
  return { ...grid, point: { x: point.x + forward[0] * distance,
    y: point.y + forward[1] * distance, z: point.z + forward[2] * distance } };
}

/** Append after the old vertex/index range; keep row zero and every playable/gap row byte-for-byte. */
export function appendGridRoad(geometry: BufferGeometry, rows: number, count: number, step: number, forward: Vec3) {
  const position = geometry.getAttribute('position') as BufferAttribute;
  const normal = geometry.getAttribute('normal') as BufferAttribute;
  const uv = geometry.getAttribute('uv') as BufferAttribute;
  const index = geometry.index!;
  for (let i = 0; i < count; i++) {
    const distance = (i - count) * step, a = (rows + 1 + i) * 2, b = i + 1 === count ? 0 : a + 2;
    for (let side = 0; side < 2; side++) {
      position.setXYZ(a + side, position.getX(side) + forward[0] * distance,
        position.getY(side) + forward[1] * distance, position.getZ(side) + forward[2] * distance);
      normal.setXYZ(a + side, normal.getX(side), normal.getY(side), normal.getZ(side));
      uv.setXY(a + side, uv.getX(side), uv.getY(side) + distance / ROAD_UV_METRES);
    }
    index.set([a,a+1,b,a+1,b+1,b],(rows+i)*6);
  }
  geometry.setDrawRange(0,(rows+count)*6);
}

/**
 * Continue the exact cross-section of an indexed, static ribbon in the same draw.
 * The first span supplies winding and vertex roles (pavement, verge, bank).
 * Position, normal, material markers and UVs of the original mesh are never regenerated.
 */
export function extendGridStrip(geometry: BufferGeometry, columns: number, firstSpanIndices: number,
  length: number, forward: Vec3, uvRate = 0, includeBefore?: number) {
  const oldIndex = geometry.index!;
  const added = Array.from(oldIndex.array.subarray(0, firstSpanIndices));
  const base = geometry.getAttribute('position').count;
  // A straight profile needs a single new row; texture coordinates interpolate continuously to the seam.
  for (const [name, raw] of Object.entries(geometry.attributes)) {
    const old = raw as BufferAttribute;
    const { array, itemSize, normalized } = old;
    const TypedArray = array.constructor as new (length: number) => typeof array;
    const extended = new TypedArray(array.length + columns * itemSize);
    extended.set(array);
    for (let col = 0; col < columns; col++) {
      for (let c = 0; c < itemSize; c++) {
        const i = col * itemSize + c;
        const value = array[i]!;
        const delta = name === 'position' ? forward[c]! : name === 'uv' && c === 1 ? uvRate : 0;
        extended[array.length + i] = value - length * delta;
      }
    }
    geometry.setAttribute(name, new BufferAttribute(extended, itemSize, normalized).setUsage(old.usage));
  }
  const index = Array.from(oldIndex.array);
  index.splice(includeBefore ?? index.length, 0, ...added.map(i => i < columns ? base + i : i - columns));
  geometry.setIndex(index);
  // Neither a previously measured bounding sphere nor its box may exclude the apron.
  geometry.boundingBox=null;
  geometry.computeBoundingSphere();
}

// Japanese house parcels: the scanned house (jp-house master) on its lot, with or without the perimeter kit
// (jp-perimeter master) and a front yard dressed with the kit's own garden species. Pure data in the house's local
// frame (metres, +Z toward the road, yaw about +Y as three rotates), sized from the shipped GLB's measured bounds;
// tokyo-homes.ts turns each part into a plan item and places a parcel whole or not at all.
import type { TokyoHomePiece } from './tokyo-homes-manifest.ts';

export type TokyoParcelKind = 'walled' | 'open' | 'fronted';
/** A part of a parcel: position and yaw in the house frame; `length` stretches a wall run along its own X. */
export interface TokyoParcelPart { piece: TokyoHomePiece; x: number; z: number; yaw: number; length: number }
type Bounds = Readonly<Record<string, readonly [number, number, number, number, number]>>;

/** Lots in the road frame: station, lateral of the house origin, kind, and an optional turn of the front from facing
 * the road toward oncoming traffic (radians): a lot skewed to the arterial, so the driver sees its gate and front wall
 * nearly face-on on the approach instead of edge-on. */
export const TOKYO_JP_PARCELS: readonly (readonly [number, number, TokyoParcelKind, number?])[] = [
  [4050, -31, 'walled', Math.PI * 2 / 9],
  [2000, -32, 'open'],
  [2074, -27.5, 'fronted'],
];
/** Gate centre along the front wall, from the house origin: the scan's gate stands 0.7 m left of the entrance. */
const GATE_X = -.7;
/** Depth of the front yard between the lot and the road, for the kinds that have one. */
export const TOKYO_JP_YARD = 3;
/** The yard's planting, kit species only (prop-reuse.md): [piece, x, z from the yard's middle] per kind. */
const PLANTING: Readonly<Record<TokyoParcelKind, readonly (readonly [TokyoHomePiece, number, number])[]>> = {
  walled: [['garden_pine', 3, .5], ['garden_pine', -3.4, -.1]],
  open: [['garden_maple', 2.6, 0], ['garden_hedge', -2.4, -.3]],
  fronted: [],
};

const across = (bounds: Bounds, piece: string) => bounds[piece]![2] - bounds[piece]![0];
const deep = (bounds: Bounds, piece: string) => bounds[piece]![3] - bounds[piece]![1];

/** Straight walls filling [u0, u1] along a side whose outward normal is (sin yaw, cos yaw), at distance `d`. */
function run(bounds: Bounds, parts: TokyoParcelPart[], yaw: number, d: number, u0: number, u1: number): void {
  const span = u1 - u0, unit = across(bounds, 'jp_wall'), count = Math.max(1, Math.round(span / unit));
  const length = span / count / unit, sin = Math.sin(yaw), cos = Math.cos(yaw);
  for (let i = 0; i < count; i++) {
    const u = u0 + span * (i + .5) / count;
    parts.push({ piece: 'jp_wall', x: sin * d + cos * u, z: cos * d - sin * u, yaw, length });
  }
}

/** Parts of one parcel. The walls stand just outside the lot pad (the house node's plan bounds) and its yard. */
export function tokyoParcelParts(kind: TokyoParcelKind, bounds: Bounds): TokyoParcelPart[] {
  const parts: TokyoParcelPart[] = [{ piece: 'home_japanese', x: 0, z: 0, yaw: 0, length: 1 }];
  const [x0, z0, x1, z1] = bounds.home_japanese!, yard = kind === 'fronted' ? 0 : TOKYO_JP_YARD;
  for (const [piece, x, z] of PLANTING[kind]) parts.push({ piece, x, z: z1 + yard / 2 + z, yaw: 0, length: 1 });
  if (kind === 'open') return parts;
  const half = deep(bounds, 'jp_wall') / 2, corner = across(bounds, 'jp_wall_corner') / 2;
  const sx = Math.max(-x0, x1) + half, front = z1 + yard + half, back = -z0 + half;
  const pillar = across(bounds, 'jp_pillar'), gate = across(bounds, 'jp_gate');
  for (const x of [-sx, sx]) for (const z of kind === 'walled' ? [-back, front] : [front]) parts.push({ piece: 'jp_wall_corner', x, z, yaw: 0, length: 1 });
  // Front (yaw 0, outward +Z, u runs along +X): wall, pillar, gate, pillar, wall.
  const left = GATE_X - gate / 2 - pillar, right = GATE_X + gate / 2 + pillar;
  parts.push({ piece: 'jp_pillar', x: left + pillar / 2, z: front, yaw: 0, length: 1 },
    { piece: 'jp_gate', x: GATE_X, z: front, yaw: 0, length: 1 },
    { piece: 'jp_pillar', x: right - pillar / 2, z: front, yaw: 0, length: 1 });
  run(bounds, parts, 0, front, -sx + corner, left);
  run(bounds, parts, 0, front, right, sx - corner);
  if (kind === 'fronted') return parts;
  // Sides and back, u along each side's own +X: at yaw π/2 z = -u, at yaw -π/2 z = u, at yaw π x = -u.
  run(bounds, parts, Math.PI / 2, sx, -front + corner, back - corner);
  run(bounds, parts, -Math.PI / 2, sx, -back + corner, front - corner);
  run(bounds, parts, Math.PI, back, -sx + corner, sx - corner);
  return parts;
}

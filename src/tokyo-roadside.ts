// Low-rise street blocks that fill the open ground between Tokyo's pavement and its set-back towers over the first
// kilometres. They are plain quads for the streets mesh (tokyo-streets.ts): no kit triangle, and the walls add no
// draw call. Far outside the driven width (ROAD_LIMIT), so nothing here is solid.
import { TOKYO_SIDE_STREETS, tokyoPlacements } from './tokyo-layout.ts';
import { blocksTokyoShortcut } from './tokyo-shortcuts.ts';
import { profileRoad } from './track-profile-road.ts';
import { trackFrame } from './track-paths.ts';

export const TOKYO_ROADSIDE = { until: 3120, bay: 24, tunnel: [838, 1362], floor: 3.2 } as const;
export interface RoadsideBlock { at: number; side: number; near: number; far: number; length: number; floors: number; tone: number; key: number }

const WALLS = ['45443f', '50493f', '3a4049', '524c43', '373c41'].map(hex => parseInt(hex, 16));
const GLASS = [.07, .09, .13] as const; // an unlit window
const LAMPS = [[.62, .4, .17], [.56, .46, .28], [.3, .42, .54]] as const; // lit windows, under the bloom threshold
const BAYS = 6, PIER = .17; // windows per floor, and the share of a bay each pier takes on either side
const hash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

let taken: { at: number; lateral: number }[] | undefined; // kit pieces already standing in the band the blocks use
// The authored placements, not the resolved layout: tokyo-clearance.ts imports the scene, which imports the streets.
const occupied = (at: number, side: number) => (taken ??= tokyoPlacements()
  .filter(item => !item.branch && item.at < TOKYO_ROADSIDE.until + 60 && Math.abs(item.lateral) > 20 && Math.abs(item.lateral) < 56))
  .some(item => Math.sign(item.lateral) === side && Math.abs(item.at - at) < 26);

/** The blocks whose centre lies in [start, end): one 24 m bay each, skipped wherever the street is already built. */
export function tokyoRoadsideBlocks(start: number, end: number): RoadsideBlock[] {
  const { bay, until, tunnel } = TOKYO_ROADSIDE, blocks: RoadsideBlock[] = [];
  for (let index = Math.max(0, Math.ceil((start - bay / 2) / bay)); ; index++) {
    const at = index * bay + bay / 2;
    if (at >= end || at > until) break;
    if (at > tunnel[0] && at < tunnel[1]) continue;
    for (const side of [-1, 1]) {
      const key = index * 2 + (side > 0 ? 1 : 0);
      const near = 27 + hash(key, 1) * 2, far = near + 10 + hash(key, 2) * 4;
      if (TOKYO_SIDE_STREETS.some(link => link.side === side && at > link.from - 14 && at < link.to + 14)) continue;
      if (occupied(at, side)) continue;
      const [x, z] = profileRoad('tokyo')!.point(at, side * (near + far) / 2);
      if (blocksTokyoShortcut(x, z, 14)) continue;
      blocks.push({ at, side, near, far, length: 16 + hash(key, 3) * 4, floors: 2 + Math.floor(hash(key, 4) * 3), tone: Math.floor(hash(key, 5) * WALLS.length), key });
    }
  }
  return blocks;
}

export interface RoadsideQuads { positions: number[]; colors: number[] }

/** Four corners per quad (two triangles 0-1-2, 1-3-2): `wall` is lit by the scene, `lit` is drawn unlit as lamps. */
export function tokyoRoadsideQuads(start: number, end: number, side: number): { wall: RoadsideQuads; lit: RoadsideQuads } {
  const wall: RoadsideQuads = { positions: [], colors: [] }, lit: RoadsideQuads = { positions: [], colors: [] };
  for (const block of tokyoRoadsideBlocks(start, end)) {
    if (block.side !== side) continue;
    const ends = [block.at - block.length / 2, block.at + block.length / 2].map(station => trackFrame('tokyo', station, true));
    // A point of the block: `along` 0..1 between its two end frames, metres from the centre line, metres above the road.
    const corner = (along: number, lateral: number, height: number): number[] => [0, 1, 2].map(axis => {
      const at = (frame: (typeof ends)[number]) => (axis ? axis === 1 ? frame.point.y : frame.point.z : frame.point.x)
        + frame.right[axis]! * side * lateral + frame.up[axis]! * height;
      return at(ends[0]!) + (at(ends[1]!) - at(ends[0]!)) * along;
    });
    const quad = (to: RoadsideQuads, rgb: readonly number[], shade: number, corners: number[][]) => {
      for (const point of corners) { to.positions.push(...point); to.colors.push(rgb[0]! * shade, rgb[1]! * shade, rgb[2]! * shade); }
    };
    const tone = WALLS[block.tone]!, rgb = [(tone >> 16) / 255, (tone >> 8 & 255) / 255, (tone & 255) / 255];
    const { near, far, floors } = block, base = -.2, top = floors * TOKYO_ROADSIDE.floor + .6;
    const face = (a0: number, l0: number, a1: number, l1: number, low: number, high: number) =>
      [corner(a0, l0, low), corner(a1, l1, low), corner(a0, l0, high), corner(a1, l1, high)];
    quad(wall, rgb, .82, face(0, far, 1, far, base, top));
    quad(wall, rgb, .74, face(0, near, 0, far, base, top));
    quad(wall, rgb, .74, face(1, near, 1, far, base, top));
    quad(wall, rgb, .5, [corner(0, near, top), corner(1, near, top), corner(0, far, top), corner(1, far, top)]);
    // The street face: per floor a spandrel, a row of four windows, then the head; the wall and its windows share
    // one plane, so nothing here depth-fights at a distance.
    for (let floor = 0; floor < floors; floor++) {
      const y = floor * TOKYO_ROADSIDE.floor, sill = y + (floor ? 1.1 : .4), head = y + 2.6;
      quad(wall, rgb, 1, face(0, near, 1, near, floor ? y : base, sill));
      quad(wall, rgb, 1, face(0, near, 1, near, head, floor === floors - 1 ? top : y + TOKYO_ROADSIDE.floor));
      for (let cell = 0; cell < BAYS; cell++) {
        const chance = hash(block.key, 10 + floor * BAYS + cell), on = chance < (floor ? .38 : .6);
        const lamp = LAMPS[Math.floor(chance * 97) % LAMPS.length]!;
        const from = (cell + PIER) / BAYS, to = (cell + 1 - PIER) / BAYS;
        quad(wall, rgb, .9, face(cell / BAYS, near, from, near, sill, head));
        quad(on ? lit : wall, on ? lamp : GLASS, 1, face(from, near, to, near, sill, head));
        quad(wall, rgb, .9, face(to, near, (cell + 1) / BAYS, near, sill, head));
      }
    }
  }
  return { wall, lit };
}

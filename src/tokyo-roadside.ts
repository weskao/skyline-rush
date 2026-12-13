// Low-rise street blocks that fill the open ground between Tokyo's pavement and its set-back towers over the first
// kilometres. They are plain quads for the streets mesh (tokyo-streets.ts): no kit triangle, and the walls add no
// draw call. Far outside the driven width (ROAD_LIMIT), so nothing here is solid.
import { TOKYO_SIDE_STREETS, tokyoPlacements } from './tokyo-layout.ts';
import { drawRoadsideFacade, facadeFloors, facadeTop, FACADES, FLOOR, hash, WALLS } from './tokyo-roadside-facade.ts';
import { blocksTokyoShortcut } from './tokyo-shortcuts.ts';
import { profileRoad } from './track-profile-road.ts';
import { trackFrame } from './track-paths.ts';
import { clashDepth, placedSlabs, TOKYO_CLASH_TOLERANCE, type Slab } from './tokyo-clash.ts';
import { sceneryPlan, SCENERY_CHUNK_METRES, tokyoPropSlabs, tokyoRunOnShifts } from './world-tour-scenery.js';

export const TOKYO_ROADSIDE = { until: 3120, bay: 24, tunnel: [838, 1362], floor: FLOOR } as const;
export interface RoadsideBlock { at: number; side: number; near: number; far: number; length: number; floors: number; tone: number; key: number;
  facade: number } // one of FACADES silhouettes (tokyo-roadside-facade.ts)

let taken: { at: number; lateral: number }[] | undefined; // kit pieces already standing in the band the blocks use
// The authored placements, not the resolved layout: tokyo-clearance.ts imports the scene, which imports the streets.
const occupied = (at: number, side: number) => (taken ??= tokyoPlacements()
  .filter(item => !item.branch && item.at < TOKYO_ROADSIDE.until + 60 && Math.abs(item.lateral) > 20 && Math.abs(item.lateral) < 56))
  .some(item => Math.sign(item.lateral) === side && Math.abs(item.at - at) < 26);
type BlockPlan = Omit<RoadsideBlock, 'key' | 'tone'>;
/** A block's clearance box in its own frame (centred on its plan), up to its highest rooftop part. */
export const roadsideBox = (block: Omit<BlockPlan, 'at' | 'side'>): [number, number, number, number, number, number] => {
  const depth = (block.far - block.near) / 2;
  return [-depth, 0, -block.length / 2, depth, facadeTop(block), block.length / 2];
};
/** The block's clearance box placed beside the road. */
export const roadsideSlabs = (block: BlockPlan): Slab[] =>
  placedSlabs({ at: block.at, lateral: block.side * (block.near + block.far) / 2 }, [roadsideBox(block)]);

let rails: Slab[][] | undefined; // the solid rail lines over the blocks' stretch, run-on spans included
// A rail line keeps its corridor: the bay it crosses stays open. Runtime only (world-tour-scenery imports the streets).
const crossesRail = (block: BlockPlan) => {
  rails ??= Array.from({ length: Math.ceil((TOKYO_ROADSIDE.until + TOKYO_ROADSIDE.bay) / SCENERY_CHUNK_METRES) + 1 },
    (_, chunk) => sceneryPlan('tokyo', chunk)).flat().filter(item => tokyoRunOnShifts(item).away.length).map(tokyoPropSlabs);
  const slabs = roadsideSlabs(block);
  return rails.some(rail => clashDepth(slabs, rail) > TOKYO_CLASH_TOLERANCE);
};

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
      // Steps one silhouette per bay plus a coin flip of one more, so three neighbouring bays never share one.
      const facade = (index + (hash(key, 6) < .5 ? 0 : 1)) % FACADES, length = 16 + hash(key, 3) * 4, floors = facadeFloors(facade, key);
      if (crossesRail({ at, side, near, far, length, floors, facade })) continue;
      blocks.push({ at, side, near, far, length, floors, tone: Math.floor(hash(key, 5) * WALLS.length), key, facade });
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
    drawRoadsideFacade(block, (set, rgb, shade, corners) => {
      const to = set === 'lit' ? lit : wall;
      for (const [along, lateral, height] of corners) {
        to.positions.push(...corner(along, lateral, height));
        to.colors.push(rgb[0]! * shade, rgb[1]! * shade, rgb[2]! * shade);
      }
    });
  }
  return { wall, lit };
}

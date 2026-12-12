// Tokyo Afterdark's residential lanes (住宅巷口): side alleys run in from the pavement between the frontage, lined on
// both sides by houses that face the lane behind block walls, gates and board fences, with gardens in the gaps behind.
// The plan is pure data in the road frame (the Tokyo placer's at / lateral / yaw / height / scale), computed once; the
// runtime (tokyo-homes-layer.ts) only draws it. Every piece stays clear of the kit layout, the roadside blocks, the
// streamed props and their rail run-ons, the details and both shortcut corridors, and stands on the street ground at
// its lowest corner. An alley is kept only when its whole lane, mouth included, is clear: no alley is sealed off.
import { TOKYO_PROCEDURAL_HOMES, type TokyoHomePiece } from './tokyo-homes-manifest.ts';
import { createClashIndex, footprintBoxes, placedSlabs, type LocalBox, type Slab } from './tokyo-clash.ts';
import { tokyoLayout, tokyoRunOn } from './tokyo-clearance.ts';
import type { TokyoPlacement } from './tokyo-layout.ts';
import { TOKYO_BANDS, TOKYO_FOOTPRINTS } from './tokyo-footprints.ts';
import { TOKYO_JP_PARCELS, TOKYO_JP_YARD, tokyoParcelParts, type TokyoParcelKind } from './tokyo-jp-parcels.ts';
import { hash } from './tokyo-roadside-facade.ts';
import { roadsideSlabs, tokyoRoadsideBlocks } from './tokyo-roadside.ts';
import { blocksTokyoShortcut } from './tokyo-shortcuts.ts';
import { profileRoad } from './track-profile-road.ts';
import { landmarkSafePlan } from './world-tour-scene.js';
import { detailSetPlan, SCENERY_CHUNK_METRES, tokyoPropSlabs, tokyoSpanSlabs } from './world-tour-scenery.js';

/** Plan bounds [minX, minZ, maxX, maxZ] and top of each node, measured on the shipped GLB (3d-asset-pipeline item 31). */
export const TOKYO_HOME_BOUNDS: Readonly<Record<TokyoHomePiece, readonly [number, number, number, number, number]>> = {
  home_kominka: [-4.42, -5.12, 4.42, 5.5, 7.59],
  home_flat: [-3.6, -4.2, 3.6, 5.22, 7.01],
  home_shed: [-3.25, -4.87, 3.25, 5.2, 9.2],
  home_apartment: [-6.75, -4.5, 7.36, 7.07, 7.04],
  home_japanese: [-4.74, -4.42, 4.65, 4.42, 5.94],
  wall_block: [-3.05, -.16, 3.05, .16, 1.63],
  wall_board: [-3, -.08, 3, .08, 1.7],
  wall_gate: [-2.23, -.55, 2.23, .55, 2.9],
  garden_pine: [-.9, -.72, .9, .72, 3.58],
  garden_maple: [-1.75, -1.27, 1.9, 1.53, 3.8],
  garden_hedge: [-2.2, -.49, 2.25, 1, 1.15],
  alley_lane: [-1.6, -6, 1.6, 6, .05],
  jp_wall: [-1, -.11, 1, .11, 1.36],
  jp_wall_corner: [-.15, -.15, .15, .15, 1.36],
  jp_pillar: [-.17, -.17, .17, .17, 1.45],
  jp_gate: [-.7, -.03, .7, .03, 1.23],
};
/** Stretches of the homes palette (tokyo-streets.ts) the lanes run off, per side. */
export const TOKYO_HOMES_STRETCHES = [
  { from: 1376, to: 3100, sides: [-1, 1] },
  { from: 3400, to: 3700, sides: [1] },
] as const;
export const TOKYO_ALLEY = { pitch: 34, shifts: [0, 4, -4, 8, -8], mouth: 22, segments: 3, segment: 12, clear: 4,
  wall: 2.3, front: 3 } as const;

export interface TokyoHomeItem {
  piece: TokyoHomePiece; at: number; lateral: number; yaw: number; height: number; scale: readonly [number, number, number];
}
/** A small species another builder owns (D: AC unit, potted plant; C: utility pole), listed here for the coordinator. */
export interface TokyoHomeFixture { species: 'ac_unit' | 'potted_plant' | 'utility_pole'; owner: 'D' | 'C'; at: number; lateral: number; yaw: number }
export interface TokyoAlley { at: number; side: number; from: number; to: number }
export interface TokyoHomesPlan { items: TokyoHomeItem[]; alleys: TokyoAlley[]; fixtures: TokyoHomeFixture[] }

/** The street ground (tokyo-streets.ts bands) below the road frame at a lateral offset, outside the kerb. */
/** Outer edge of the pavement (tokyo-streets.ts bands): no home piece stands nearer the centreline. */
const PAVEMENT = 21.9;
export function tokyoHomeGround(lateral: number): number {
  const d = Math.abs(lateral);
  if (d <= PAVEMENT) return -.025;
  if (d <= 24.6) return -.025 - .09 * (d - 21.9) / 2.7;
  return d <= 48 ? -.115 - .005 * (d - 24.6) / 23.4 : -.12;
}
/** Station and lateral of a local corner (x, z) of an item: local z points back along the road. */
export function homeCorner(item: Omit<TokyoHomeItem, 'piece' | 'height'>, x: number, z: number): [number, number] {
  const cos = Math.cos(item.yaw), sin = Math.sin(item.yaw), [sx, , sz] = item.scale;
  return [item.at + sin * sx * x - cos * sz * z, item.lateral + cos * sx * x + sin * sz * z];
}
/** Lowest street ground under the four plan corners: the piece sinks there, never floats. */
function grounded(item: Omit<TokyoHomeItem, 'height'>): TokyoHomeItem {
  const [x0, z0, x1, z1] = TOKYO_HOME_BOUNDS[item.piece];
  let height = Infinity;
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const) height = Math.min(height, tokyoHomeGround(homeCorner(item, x, z)[1]));
  return { ...item, height };
}
/** Clearance volume of a piece: its plan box to its top; a lane keeps `TOKYO_ALLEY.clear` metres of headroom. */
export function homeBox(piece: TokyoHomePiece): LocalBox {
  const [x0, z0, x1, z1, top] = TOKYO_HOME_BOUNDS[piece];
  return [x0, 0, z0, x1, piece === 'alley_lane' ? TOKYO_ALLEY.clear : top, z1];
}
export const homeSlabs = (item: TokyoHomeItem): Slab[] => placedSlabs(item, [homeBox(item.piece)]);

/** Everything the homes give way to, as one clash index (built once per plan): along the lanes and around each
 * parcel, which may stand far past them (the walled one at 7,640 m once stood on a vending machine nothing checked). */
function blockers() {
  const index = createClashIndex<string>(), chunks = new Set<number>();
  for (const item of tokyoLayout()) if (TOKYO_FOOTPRINTS[item.piece]) index.add(placedSlabs(item, footprintBoxes(item.piece)), 'kit');
  for (const [from, to] of [[1300, 3800], ...TOKYO_JP_PARCELS.map(([at]) => [at - 60, at + 60])] as const) {
    for (const block of tokyoRoadsideBlocks(from, to)) index.add(roadsideSlabs(block), 'roadside');
    for (let chunk = Math.floor(from / SCENERY_CHUNK_METRES); chunk <= Math.floor(to / SCENERY_CHUNK_METRES); chunk++) chunks.add(chunk);
  }
  for (const chunk of chunks) {
    for (const prop of landmarkSafePlan('tokyo', chunk, false, true)) {
      index.add(tokyoPropSlabs(prop), 'prop');
      for (const dx of tokyoRunOn(prop)) index.add(tokyoSpanSlabs(prop, dx), 'run-on');
    }
    for (const detail of detailSetPlan('tokyo', chunk, 'high', null, true)) index.add(tokyoPropSlabs(detail), 'detail');
  }
  return index;
}

const radius = (piece: TokyoHomePiece) => { const [x0, z0, x1, z1] = TOKYO_HOME_BOUNDS[piece]; return Math.hypot(Math.max(-x0, x1), Math.max(-z0, z1)); };
const clearOfShortcuts = (item: TokyoHomeItem) => {
  const [x, z] = profileRoad('tokyo')!.point(item.at, item.lateral);
  return !blocksTokyoShortcut(x, z, radius(item.piece) * Math.max(item.scale[0], item.scale[2]));
};

const HOMES = TOKYO_PROCEDURAL_HOMES, WALLS = ['wall_gate', 'wall_block', 'wall_board'] as const;
const GARDENS = ['garden_pine', 'garden_maple', 'garden_hedge'] as const;

/** The air the driver looks through at a parcel's front, from over the lowest footprint band (kerb rails, work barriers) to the eaves: straight out to the
 * roadside, and the wedge back to the kerb 35 m before it, as the chase camera sees it on the approach. A building there
 * hides the house (the first walled sites stood behind kit houses: at 1380 m straight out, at 1920 m on the approach). */
const BUILDINGS = new Set(['kit', 'roadside', 'home']); // street props (vending machines, lamps, signs) are thin or low
const APPROACH = 35, WEDGE_STEPS = 8;
export function tokyoParcelSightline(house: Omit<TokyoPlacement, 'piece'>, kind: TokyoParcelKind): Slab[] { // at road level, as the driver's eye
  const [x0, , x1, z1, top] = TOKYO_HOME_BOUNDS.home_japanese, front = z1 + (kind === 'fronted' ? 0 : TOKYO_JP_YARD) + .5;
  const kerb = Math.abs(house.lateral) - 10, back = Math.sign(house.lateral) * APPROACH; // local +x/−x is upstream on the right/left
  const at = (from: number, to: number, t: number) => from + (to - from) * t, y0 = TOKYO_BANDS[1][0], y1 = top * .6;
  const boxes: LocalBox[] = [[x0, y0, front, x1, y1, kerb]];
  for (let i = 0; i < WEDGE_STEPS; i++) {
    const a = i / WEDGE_STEPS, b = (i + 1) / WEDGE_STEPS;
    const left = Math.min(at(x0, back, a), at(x0, back, b)), right = Math.max(at(x1, back, a), at(x1, back, b));
    boxes.push([left, y0, at(front, kerb, a), right, y1, at(front, kerb, b)]);
  }
  return placedSlabs(house, boxes);
}

/** A parcel's house placement: facing the road, turned by `turn` toward the traffic that approaches it. */
export const tokyoParcelHouse = (at: number, lateral: number, turn = 0) =>
  ({ at, lateral, yaw: -Math.sign(lateral) * (Math.PI / 2 - turn), scale: [1, 1, 1] as const });

/** A Japanese house parcel's parts in the road frame, all sunk to the lowest ground under any of them; null if any clashes. */
function parcelAt(house: ReturnType<typeof tokyoParcelHouse>, kind: TokyoParcelKind, taken: ReturnType<typeof createClashIndex<string>>) {
  const parts = tokyoParcelParts(kind, TOKYO_HOME_BOUNDS).map(({ piece, x, z, yaw, length }) => {
    const [partAt, partLateral] = homeCorner(house, x, z);
    return grounded({ piece, at: partAt, lateral: partLateral, yaw: house.yaw + yaw, scale: [length, 1, 1] });
  });
  const height = Math.min(...parts.map(part => part.height)), items = parts.map(part => ({ ...part, height }));
  const slabs = items.map(homeSlabs);
  const onPavement = items.some(item => { const [x0, z0, x1, z1] = TOKYO_HOME_BOUNDS[item.piece];
    return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].some(([x, z]) => Math.abs(homeCorner(item, x, z)[1]) < PAVEMENT); });
  if (onPavement || slabs.some(slab => taken.clash(slab) !== undefined) || !items.every(clearOfShortcuts)) return null;
  if (taken.clash(tokyoParcelSightline(house, kind), owner => !BUILDINGS.has(owner)) !== undefined) return null;
  for (const slab of slabs) taken.add(slab, 'home');
  return items;
}

/** One lane and the houses on both its sides, or null when the lane itself is not clear. */
function alleyAt(at: number, side: number, key: number, taken: ReturnType<typeof createClashIndex<string>>) {
  const { mouth, segments, segment } = TOKYO_ALLEY, lanes: TokyoHomeItem[] = [];
  for (let i = 0; i < segments; i++) {
    lanes.push(grounded({ piece: 'alley_lane', at, lateral: side * (mouth + segment * (i + .5)), yaw: Math.PI / 2, scale: [1, 1, 1] }));
  }
  if (lanes.some(lane => taken.clash(homeSlabs(lane)) !== undefined || !clearOfShortcuts(lane))) return null;
  const items = [...lanes], fixtures: TokyoHomeFixture[] = [];
  const keep = (item: TokyoHomeItem) => {
    const slabs = homeSlabs(item);
    if (taken.clash(slabs) !== undefined || !clearOfShortcuts(item)) return false;
    taken.add(slabs, 'home'); items.push(item); return true;
  };
  for (const lane of lanes) taken.add(homeSlabs(lane), 'lane');
  for (const facing of [1, -1]) { // 1: houses on the far (larger `at`) side face back along the road, yaw 0
    let cursor = mouth + 3, previous = -1;
    for (let row = 0; row < 6; row++) {
      const h = hash(key * 7 + facing, row);
      const variant = previous < 0 ? Math.floor(h * HOMES.length) : (previous + 1 + Math.floor(h * (HOMES.length - 1))) % HOMES.length;
      const piece = HOMES[variant]!, [x0, z0, x1, z1] = TOKYO_HOME_BOUNDS[piece];
      const s = .92 + hash(key, row * 3 + facing + 9) * .14, tall = s * (.95 + hash(key, row + 17 * facing) * .15);
      // Local +X points to the road's right at yaw 0 and to its left at yaw π, so the row grows away from the road.
      const width = (x1 - x0) * s, lateral = side * (cursor + width / 2), outward = side * facing;
      const yaw = (facing > 0 ? 0 : Math.PI) + (hash(key, row + 31) - .5) * .04;
      const centre = lateral - facing * ((x0 + x1) / 2) * s;
      cursor += width + 1 + hash(key, row + 43) * 1.4;
      if (cursor > mouth + segments * segment + 6) break;
      const at0 = at + facing * (TOKYO_ALLEY.front + z1 * s);
      const house = grounded({ piece, at: at0, lateral: centre, yaw, scale: [s, tall, s] });
      if (!keep(house)) continue;
      previous = variant;
      const wall = WALLS[(key + row + (facing > 0 ? 0 : 1)) % WALLS.length]!;
      keep(grounded({ piece: wall, at: at + facing * TOKYO_ALLEY.wall, lateral: centre, yaw, scale: [1, 1, 1] }));
      const garden = GARDENS[Math.floor(hash(key, row + 57 * facing) * GARDENS.length)]!;
      const reach = garden === 'garden_hedge' ? TOKYO_HOME_BOUNDS[garden][3] : radius(garden);
      keep(grounded({ piece: garden, at: at0 + facing * (-z0 * s + 1.2 + reach), lateral: centre,
        yaw: yaw + (garden === 'garden_hedge' ? 0 : hash(key, row + 71) * Math.PI * 2), scale: [1, .9 + hash(key, row + 83) * .25, 1] }));
      // D's species on this house: an AC unit on the side away from the road, a potted plant by the gate.
      const [acAt, acLateral] = homeCorner(house, outward > 0 ? x1 + .35 : x0 - .35, 0);
      fixtures.push({ species: 'ac_unit', owner: 'D', at: acAt, lateral: acLateral, yaw: house.yaw + Math.PI / 2 * Math.sign(outward) });
      fixtures.push({ species: 'potted_plant', owner: 'D', at: at + facing * (TOKYO_ALLEY.wall - .6), lateral: centre + side * 1.6, yaw: house.yaw });
    }
  }
  // C's utility poles down one kerb of the lane, from the mouth.
  for (let i = 0; i < segments; i++) fixtures.push({ species: 'utility_pole', owner: 'C', at: at + 2, lateral: side * (mouth + 1.5 + segment * i), yaw: 0 });
  return { items, fixtures, alley: { at, side, from: mouth, to: mouth + segments * segment } };
}

let plan: TokyoHomesPlan | undefined;
/** The shipped residential plan, computed once from static data. */
export function tokyoHomesPlan(): TokyoHomesPlan {
  if (plan) return plan;
  const taken = blockers(), result: TokyoHomesPlan = { items: [], alleys: [], fixtures: [] };
  for (const { from, to, sides } of TOKYO_HOMES_STRETCHES) {
    for (const side of sides) {
      for (let at = from + TOKYO_ALLEY.pitch / 2; at < to; at += TOKYO_ALLEY.pitch) {
        const key = Math.round(at) * 2 + (side > 0 ? 1 : 0);
        for (const shift of TOKYO_ALLEY.shifts) {
          const found = alleyAt(at + shift, side, key, taken);
          if (!found) continue;
          result.items.push(...found.items); result.fixtures.push(...found.fixtures); result.alleys.push(found.alley);
          break;
        }
      }
    }
  }
  for (const [at, lateral, kind, turn] of TOKYO_JP_PARCELS) result.items.push(...parcelAt(tokyoParcelHouse(at, lateral, turn), kind, taken) ?? []);
  result.items.sort((a, b) => a.at - b.at);
  return plan = result;
}

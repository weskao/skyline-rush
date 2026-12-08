// Where Tokyo Afterdark's street vendors and local props stand (assets-src/tokyo-yatai). A pure plan: the same poses on
// every tier, every run. Stalls, vending machines, plants and menu boards stand on the pavement; outdoor units, signs,
// lanterns and noren hang on the street houses of the resolved kit layout. All of it is non-solid dressing like the
// streamed `vending` prop: the pavement is outside the 11.05 m the car can reach.
import { RACE_TRACKS } from './race-tracks.ts';
import { profileRoad } from './track-profile-road.ts';
import { blocksTokyoShortcut } from './tokyo-shortcuts.ts';
import { tokyoLayout } from './tokyo-clearance.ts';
import { TOKYO_FOOTPRINTS } from './tokyo-footprints.ts';
import { createClashIndex, footprintBoxes, placedSlabs, type LocalBox } from './tokyo-clash.ts';
import { TOKYO_SIDE_STREETS, type TokyoPlacement } from './tokyo-layout.ts';
import { seededRng } from './rng.ts';
import { TOKYO_STALL_FAR } from './tokyo-yatai-manifest.ts';
import { tokyoStreamedSlabs } from './tokyo-yatai-streamed.ts';
import { tokyoShopAttachments, type TokyoShop } from './tokyo-shops-plan.ts';
import { TOKYO_STATION_DRESSING } from './tokyo-rail-station.ts';
import { tokyoHomeGround } from './tokyo-homes.ts';

export interface YataiItem {
  node: string; at: number; lateral: number; yaw: number; height?: number;
  scale: readonly [number, number, number]; far?: string; host?: TokyoPlacement;
  shop?: TokyoShop; alley?: true;
}

/** Reuse the vendors' mounted fixtures in the authored storefront sockets. */
export function tokyoStreetLifePlan(shops: readonly TokyoShop[]): YataiItem[] {
  const plan = [...tokyoYataiPlan()];
  for (const shop of shops) {
    if (shop.piece !== 'shop_izakaya' && shop.piece !== 'shop_konbini') continue;
    for (const point of tokyoShopAttachments(shop)) {
      const node = point.species === 'lantern' ? 'paper_lantern' : point.species === 'noren' ? 'noren_curtain_short' : point.species;
      plan.push({ ...point, node, scale: [1, 1, 1], shop });
    }
  }
  return plan.sort((a, b) => a.at - b.at);
}

/** Road distances (m) with no vendor props: the crossing and tunnel, the worksite and plaza, the rail line, station and boost tunnels. */
export const TOKYO_YATAI_SPANS = [[520, 1400], [3120, 4750], [4580, 6130], [8190, 8930]] as const;
const START = 140, FINISH = 200; // the grid and the finish run-on stay as they are

// Local boxes [minX, minY, minZ, maxX, maxY, maxZ] at scale 1, measured on the shipped GLB (tests/tokyo-yatai-glb.test.js
// prints the same bounds); a hanging piece's y is below its mount point.
const box = (x: number, y0: number, z0: number, y1: number, z1: number, x1 = x): LocalBox => [-x, y0, z0, x1, y1, z1];
export const TOKYO_YATAI_BOXES: Record<string, LocalBox[]> = {
  yatai_ramen: [[-1.96, .05, -.86, 2.02, 2.65, 1.24]], yatai_oden: [[-1.32, .05, -.67, 1.44, 2.32, 1.05]],
  vending_machine: [box(.39, .05, -.36, 1.83, .39)], vending_machine_wide: [box(.8, .05, -.36, 1.83, .39)],
  potted_plant: [box(.28, .05, -.26, .95, .26)], potted_plant_tall: [box(.32, .05, -.32, 1.81, .32)],
  menu_board: [box(.26, .05, -.21, .95, .1)], ac_unit: [box(.39, 0, 0, 1.48, .54)],
  shop_sign: [box(.23, -1.55, 0, 0, .35)], shop_sign_wide: [box(.8, -.55, 0, 0, .35)],
  paper_lantern: [box(.2, -.67, -.2, 0, .2)], paper_lantern_round: [box(.32, -.55, -.32, 0, .32)],
  noren_curtain: [box(.95, -.8, -.02, .02, .02)], noren_curtain_short: [box(.55, -.55, -.02, .02, .02)],
};

const WALL = 3.43; // a street house's plain front wall in its own frame (every kit house is a 6.85 m block about its origin)
const HOUSES = new Set(['house_gable', 'house_hip', 'noren_shop']);
const spanOf = (at: number) => TOKYO_YATAI_SPANS.some(([from, to]) => at >= from && at <= to);
const alongOf = (item: { at: number; lateral: number }, x: number) => item.at - Math.sign(item.lateral) * x;

let plan: YataiItem[] | undefined;
/** The shipped plan, built once (static data: the layout and the streamed props are fixed). */
export const tokyoYataiPlan = (): YataiItem[] => plan ??= buildPlan();

function buildPlan(): YataiItem[] {
  const road = profileRoad('tokyo')!, rng = seededRng(7007, 'tokyo-yatai-v1');
  const layout = tokyoLayout(), index = createClashIndex<object | null>(), items: YataiItem[] = [];
  for (const item of layout) if (TOKYO_FOOTPRINTS[item.piece]) index.add(placedSlabs(item, footprintBoxes(item.piece)), item);
  for (const slabs of tokyoStreamedSlabs(RACE_TRACKS.tokyo.length)) index.add(slabs, null);

  function accept(item: YataiItem, reach: number, authored = false): boolean {
    if ((!authored && spanOf(item.at)) || item.at < START || item.at > RACE_TRACKS.tokyo.length - FINISH) return false;
    const [x, z] = road.point(item.at, item.lateral);
    if (blocksTokyoShortcut(x, z, reach)) return false;
    const slabs = placedSlabs(item, TOKYO_YATAI_BOXES[item.node]!);
    if (index.clash(slabs, owner => owner !== null && owner === item.host) !== undefined) return false;
    index.add(slabs, item);
    items.push(item);
    return true;
  }

  // These fixtures occupy specific forecourt plots; general vendors still stay out of the station district.
  for (const { species: node, ...plot } of TOKYO_STATION_DRESSING) {
    const [, bottom, back] = TOKYO_YATAI_BOXES[node]![0]!;
    const height = tokyoHomeGround(Math.abs(plot.lateral) - back) - bottom;
    accept({ ...plot, node, height, scale: [1, 1, 1] }, 2, true);
  }

  // The canopy shelters each stall at the near edge of its side street, short of the parked vehicles farther in.
  for (const [index, node] of (['yatai_ramen', 'yatai_oden'] as const).entries()) {
    const { to, side } = TOKYO_SIDE_STREETS[index]!;
    accept({ node, at: to - (index === 0 ? 2 : 4), lateral: side * 16.5, yaw: 0, height: -.12,
      scale: [1, 1, 1], far: TOKYO_STALL_FAR[node]!, alley: true }, 3, true);
  }

  // Stalls along the pavement, alternating ramen and oden, with the small props that gather round them.
  let count = 0;
  for (let at = START + 20, stall = 0; at < RACE_TRACKS.tokyo.length - FINISH; at += 76 + rng() * 30, stall++) {
    if (spanOf(at)) continue;
    const side = (stall + (rng() < .3 ? 1 : 0)) % 2 ? 1 : -1, node = rng() < .5 ? 'yatai_ramen' : 'yatai_oden';
    const s = .94 + rng() * .16, lateral = side * (15.4 + rng() * .7);
    let placed: YataiItem | undefined;
    for (const shift of [0, 3, -3, 6, -6, 9, -9]) {
      const item: YataiItem = { node, at: at + shift, lateral, yaw: -side * Math.PI / 2, scale: [s, s * (.96 + rng() * .08), s], far: TOKYO_STALL_FAR[node] };
      if (accept(item, 3)) { placed = item; break; }
    }
    if (!placed) continue;
    count++;
    const reach = (node === 'yatai_ramen' ? 2.02 : 1.44) * s;
    if (count % 2) accept({ node: count % 4 === 1 ? 'vending_machine' : 'vending_machine_wide', at: alongOf(placed, reach + (count % 4 === 1 ? .6 : 1)), lateral: side * 15.1, yaw: -side * Math.PI / 2, scale: [1, 1, 1] }, 2);
    const grow = .9 + rng() * .3;
    accept({ node: count % 3 ? 'potted_plant' : 'potted_plant_tall', at: alongOf(placed, -(1.9 * s + .5)), lateral: side * 15.2, yaw: placed.yaw + rng() * 6, scale: [grow, grow, grow] }, 2);
    if (count % 3 === 0) accept({ node: 'menu_board', at: alongOf(placed, reach + .5), lateral: side * 14.7, yaw: -side * Math.PI / 2 + (rng() - .5) * .3, scale: [1, 1, 1] }, 2);
  }

  // Wall props on the street houses of the resolved layout.
  const houses = layout.filter(item => HOUSES.has(item.piece) && !item.branch && Math.abs(item.lateral) > 20 && Math.abs(item.lateral) < 27);
  for (const [n, host] of houses.entries()) {
    const side = Math.sign(host.lateral), sx = host.scale?.[0] ?? 1, sz = host.scale?.[2] ?? 1, ground = host.height ?? 0;
    const hang = (node: string, x: number, y: number, standoff = 0) => accept({
      node, at: alongOf(host, x * sx), lateral: host.lateral - side * (WALL * sz + standoff), yaw: host.yaw ?? 0, height: ground + y, scale: [1, 1, 1], host,
    }, 1);
    if (n % 3 === 0) hang('ac_unit', n % 2 ? 2.5 : -2.5, 2.7);
    if (n % 4 === 1) hang(host.piece === 'noren_shop' ? 'shop_sign_wide' : 'shop_sign', n % 2 ? -1.4 : 1.4, host.piece === 'noren_shop' ? 3.7 : 4.7);
    if (host.piece === 'noren_shop') {
      hang(n % 2 ? 'noren_curtain' : 'noren_curtain_short', 0, 2.3, .12);
      hang(n % 2 ? 'paper_lantern' : 'paper_lantern_round', -2, 3.1, .45);
      hang(n % 2 ? 'paper_lantern' : 'paper_lantern_round', 2, 3.1, .45);
    }
  }
  return items.sort((a, b) => a.at - b.at);
}

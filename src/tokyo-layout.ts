import { profileRoad } from './track-profile-road.ts';
import { blocksTokyoShortcut, TOKYO_BRANCH_LANE, TOKYO_SHORTCUTS, tokyoShortcutFrame } from './tokyo-shortcuts.ts';
import { TOKYO_WORKSITE, tokyoWorksiteGround } from './tokyo-worksite.ts';
import { TOKYO_FOOTPRINTS } from './tokyo-footprints.ts';
import { addTokyoShopBicycles, addTokyoStreetDensity, addTokyoViaductStreets } from './tokyo-street-density.ts';
import type { TOKYO_PIECES } from './model-manifest-tokyo.ts';

type Piece = (typeof TOKYO_PIECES)[number];
export interface TokyoPlacement {
  piece: Piece;
  at: number;
  lateral: number;
  yaw?: number;
  height?: number;
  branch?: 'A' | 'B';
  highOnly?: true;
  scale?: readonly [number, number, number];
}

export const TOKYO_CROSSING = 712;
export const TOKYO_RAIL = { from: 4880, to: 5300, heightScale: .64 } as const;
export const TOKYO_TRAIN = { at: 4948, cars: 4, spacing: 24, lateral: -3, height: 8.55 * TOKYO_RAIL.heightScale } as const;
/** Service speed in m/s, shared by draw, collision and positional sound (79.2 km/h). */
export const TOKYO_SERVICE_SPEED = 22;
/** Seconds with no train between full passes, shared by the deck and crossing lines. */
export const TOKYO_TRAIN_GAP_MIN = 3, TOKYO_TRAIN_GAP_RANGE = 6;
// The deck train as solid parts, `shift` m past its station (tokyo-train-motion.ts runs it on race time): two halves per car, each under the 20 m prop look-back
// (car-collisions.js firstProp). Envelope from the kit's `train` piece: 3.85 m wide, 23.47 m long, 3.56 m tall.
export const TOKYO_TRAIN_HALF = 11.735;
export const TOKYO_TRAIN_HALF_WIDTH = 1.925;
/** Where a half starts, `shift` m past the station: the one formula every copy of the train uses. */
export const tokyoTrainHalfFrom = (half: number, shift = 0) =>
  TOKYO_TRAIN.at + shift + (half >> 1) * TOKYO_TRAIN.spacing + (half % 2 - 1) * TOKYO_TRAIN_HALF;
// The deck train's line (owner, 2026-12-06): it runs 300 m on past each deck end and curves LEFT, the train's side.
// Beyond an end, u m out: lateral = TOKYO_TRAIN.lateral - u²/(2·220) for u ≤ 150 m (a 220 m radius arc, C1 with the
// straight deck), then the arc's tangent (slope 150/220 = .68). The train's outer side (|lateral| - 1.925) clears the
// road edge (11.05 m) from u = 66 m (-12.9 m at 65, -14.1 m at 70); at the line ends lateral is -156 m.
export const TOKYO_RAIL_LINE = { from: TOKYO_RAIL.from - 300, to: TOKYO_RAIL.to + 300 } as const;
const LINE_RADIUS = 220, LINE_ARC = 150;
const beyondDeck = (at: number) => Math.max(0, TOKYO_RAIL.from - at, at - TOKYO_RAIL.to);
/** The line's centre, m right of the road centre, at road distance `at`: TOKYO_TRAIN.lateral on the deck. */
export function tokyoRailLateral(at: number): number {
  const u = beyondDeck(at);
  return TOKYO_TRAIN.lateral - (u <= LINE_ARC ? u * u : LINE_ARC * (2 * u - LINE_ARC)) / (2 * LINE_RADIUS);
}
/** d lateral / d distance of the line at `at` (0 on the deck). */
export function tokyoRailSlope(at: number): number {
  const turn = Math.min(beyondDeck(at), LINE_ARC) / LINE_RADIUS;
  return at > TOKYO_RAIL.to ? -turn : turn;
}
// The viaduct that carries the line on past each deck end: a two-track deck `halfWidth` m either side of its centre,
// `depth` m of girder under the deck top (TOKYO_TRAIN.height). Physics and every drawn tier read these, never a copy.
export const TOKYO_RUN_ON = { halfWidth: 6.2, depth: 1.4 } as const;
/** The run-on viaduct's centre, m right of the road centre: the deck's centre line carried along the line's curve. */
export const tokyoRunOnCentre = (at: number) => tokyoRailLateral(at) - TOKYO_TRAIN.lateral;
// A car body reaches 11.05 m from the road centre (game.js ROAD_LIMIT 10.2 + its .85 m half width), the drawn road
// edge. The run-on viaduct's right edge leaves that reach u m past each deck end, on the arc (u²/2R = reach + halfWidth,
// u = 87.1 m). Between these stations it overhangs the road and is solid (neon-roof.ts); beyond them no car can touch it,
// so draw it on along the line, but nothing a car could meet (pier, parapet) may stand on the road between them.
const CAR_REACH = 11.05, RUN_ON_REACH = Math.sqrt(2 * LINE_RADIUS * (CAR_REACH + TOKYO_RUN_ON.halfWidth));
/** Road distances where the run-on viaduct's solid band starts (before the deck) and ends (after it). */
export const TOKYO_RUN_ON_SOLID = { from: TOKYO_RAIL.from - RUN_ON_REACH, to: TOKYO_RAIL.to + RUN_ON_REACH } as const;
export const tokyoTrainParts = (shift = 0) => Array.from({ length: TOKYO_TRAIN.cars * 2 }, (_, half) => {
  const from = tokyoTrainHalfFrom(half, shift);
  return {
    from, to: from + TOKYO_TRAIN_HALF, left: TOKYO_TRAIN.lateral - TOKYO_TRAIN_HALF_WIDTH, right: TOKYO_TRAIN.lateral + TOKYO_TRAIN_HALF_WIDTH,
    bottom: TOKYO_TRAIN.height, top: TOKYO_TRAIN.height + 3.56, kind: 'train',
  };
});
export const TOKYO_TOWER ={ at: 4020, offset: 130, preview: 3580 } as const;
export const TOKYO_SIDE_STREETS = [
  { from: 625, to: 639, side: -1 },
  { from: 781, to: 795, side: 1 },
] as const;
export function clearsTokyoSideStreet(item: TokyoPlacement): boolean {
  if (item.branch || Math.abs(item.lateral) >= 30) return true;
  const half = 4.3 * (item.scale?.[0] ?? 1);
  return TOKYO_SIDE_STREETS.every(mouth => mouth.side !== Math.sign(item.lateral) ||
    item.at + half <= mouth.from || item.at - half >= mouth.to);
}
export const isTokyoStationDistrict = (at: number) => at >= 4750 && at <= 5400;
export const isTokyoLandmarkDistrict = (at: number) =>
  (at >= 535 && at < 835) || (at >= 3060 && at <= 4620) ||
  isTokyoStationDistrict(at) || (at >= 9080 && at <= 10_450);

export function tokyoPlacements(): TokyoPlacement[] {
  const rows: TokyoPlacement[] = [
    { piece: 'crossing_signal', at: 698, lateral: -15.8 },
    { piece: 'crossing_signal', at: 766, lateral: -15.8 },
  ];
  for (const [side, stations] of [[-1, [664, 670, 676, 751, 757, 763, 4793, 4799, 4805]],
    [1, [664, 670, 676, 751, 757, 763, 5361, 5367, 5373]]] as const) {
    for (const at of stations) rows.push({ piece: 'sidewalk_guard', at, lateral: side * 16.55, height: -.025, highOnly: true });
  }
  for (const side of [-1, 1]) {
    for (let index = -1; index <= 1; index += 1) {
      rows.push({ piece: index === 0 ? 'crossing_podium' : 'retail_corner', at: TOKYO_CROSSING + index * 36,
        lateral: side * (37 + index + side), yaw: -side * Math.PI / 2,
        scale: [1 + index * .08, 1 + side * .14 + index * .06, 1] });
    }
    for (let station = 3140; station < 4590; station += 24) {
      rows.push({ piece: 'work_barrier', at: station, lateral: side * 14 });
    }
  }
  // Raised straight-or-left arrows in the branch lane before each fork.
  for (const { from } of TOKYO_SHORTCUTS) {
    for (const back of [80, 45]) rows.push({ piece: 'road_arrow', at: from - back, lateral: TOKYO_BRANCH_LANE, height: .04 });
  }
  addStreetFrontages(rows);
  for (const [bay, at] of [3900, 4020, 4140, 4260, 4380].entries()) {
    rows.push({ piece: 'service_hall', at, lateral: 46 + bay % 3 * 5, yaw: Math.PI / 2,
      scale: [1 + bay % 2 * .17, .78 + bay % 3 * .22, 1] });
  }
  rows.push({ piece: 'work_crane', at: 4052, lateral: 61 }, { piece: 'work_crane', at: 4312, lateral: 66, yaw: Math.PI });
  for (let at = TOKYO_RAIL.from + 14; at < TOKYO_RAIL.to; at += 28) {
    rows.push({ piece: 'rail_span', at, lateral: 0, scale: [1, TOKYO_RAIL.heightScale, 1] });
    for (const piece of ['rail_span_detail', 'rail_span_lights'] as const) rows.push({ piece, at, lateral: 0, scale: [1, TOKYO_RAIL.heightScale, 1], highOnly: true });
  }
  // The closed end faces at 4880 and 5300, drawn with the end spans (kit y -14 faces outward).
  for (const [at, yaw] of [[TOKYO_RAIL.from + 14, 0], [TOKYO_RAIL.to - 14, Math.PI]]) {
    rows.push({ piece: 'rail_span_portal', at, lateral: 0, yaw, scale: [1, TOKYO_RAIL.heightScale, 1] });
  }
  rows.push(
    { piece: 'noren_shop', at: 4770, lateral: -26, yaw: Math.PI / 2 },
    { piece: 'house_hip', at: 4802, lateral: 24, yaw: -Math.PI / 2 },
    { piece: 'noren_shop', at: 4858, lateral: 26, yaw: -Math.PI / 2 },
    { piece: 'station_wayfinding_pylon', at: 4812, lateral: -17, yaw: Math.PI / 2 },
    { piece: 'station_stair_canopy', at: 4828, lateral: -19, yaw: Math.PI / 2 },
    { piece: 'station_kiosk', at: 4848, lateral: -19, yaw: Math.PI / 2 },
    { piece: 'station_wayfinding_pylon', at: 5316, lateral: 17, yaw: -Math.PI / 2 },
    { piece: 'station_stair_canopy', at: 5344, lateral: 19, yaw: -Math.PI / 2 },
    { piece: 'station_kiosk', at: 5378, lateral: 19, yaw: -Math.PI / 2 },
  );
  for (let index = 0, at = 140; at < 11_400; index += 1, at += 87) {
    for (const side of [-1, 1]) {
      if (side === -1 && at > TOKYO_TOWER.preview - 240 && at < TOKYO_TOWER.at + 120) continue; // Keep the tower plaza and its approach open.
      if (at > 620 && at < 820) continue; // Set back the tall row behind the crossing.
      const type = (index + (side === 1 ? 1 : 0)) % 3;
      const station = isTokyoStationDistrict(at);
      const crossing = at >= 520 && at <= 950;
      // Two-storey homes, the tower approach and the worksite keep their offices back as a low skyline.
      const setBack = crossing || (at >= 1300 && at <= 3120) || (at >= 3360 && at <= 4600);
      const lowSkyline = station || setBack;
      const piece = type === 2 ? 'retail_corner' : type === 1 || lowSkyline ? 'office_mid' : 'office_tall';
      const variation = 1 + Math.sin(index * 2.83 + side) * .18;
      const offset = station ? 70 + index % 3 * 9 : (setBack ? 114 : 63) + index % 4 * 14;
      rows.push({ piece, at: at + side * 14, lateral: side * offset, yaw: -side * Math.PI / 2,
        scale: [1 + (index % 3) * .08, variation * (lowSkyline ? .62 : 1) + side * .12, variation] });
    }
  }
  const frontages = ['house_gable', 'house_hip', 'noren_shop'] as const;
  for (const [start, end] of [[1376, 1910], [1976, 2796], [2860, 3080], [3400, 3710], [4630, 4760], [5350, 5435]]) {
    for (let at = start, plot = 0; at < end; at += 18, plot++) {
      // Cross streets interrupt each block. The tower sightline and the shortcut-facing shoulder stay clear.
      if (plot % 9 === 8) continue;
      for (const side of [-1, 1]) {
        if (at >= 1976 && at < 2796 || at >= 3400 && at < 3710) {
          if (side === -1) continue;
        }
        const type = (plot + (side > 0 ? 1 : 0)) % frontages.length;
        const variation = Math.sin(plot * 1.9 + side);
        rows.push({ piece: frontages[type]!, at: at + side * 2, lateral: side * (23 + variation),
          yaw: -side * Math.PI / 2, scale: [1.12 + .15 * variation, 1 + .11 * variation, 1] });
      }
    }
  }
  for (let at = 544; at < 870; at += 44) {
    const index = (at - 544) / 44;
    for (const side of [-1, 1]) {
      rows.push({ piece: index % 2 ? 'office_mid' : 'retail_corner', at: at + side * 6, lateral: side * (57 + (index % 3) * 7),
        yaw: -side * Math.PI / 2, scale: [.84, .58 + (index % 3) * .13, .9] });
    }
  }
  // Small blocks carry the station shopping street into the quieter return boulevard.
  for (const start of [5610, 6060, 6680, 7290, 8020, 8660]) {
    const side = start % 4 === 0 ? -1 : 1;
    for (const [plot, piece] of frontages.entries()) {
      rows.push({ piece, at: start + plot * 17, lateral: side * (23 + plot % 2),
        yaw: -side * Math.PI / 2, scale: [1.06, .98, 1] });
    }
  }
  for (let at = 9100; at < 10_600; at += 62) {
    rows.push({ piece: 'office_mid', at, lateral: 38, yaw: -Math.PI / 2, scale: [.89, .64 + (at % 190) / 210, .89] });
    rows.push({ piece: 'retail_corner', at: at + 28, lateral: 31, yaw: -Math.PI / 2, scale: [.74, .53, .78] });
  }
  for (let at = 9350; at < 10_630; at += 92) {
    rows.push({ piece: 'office_tall', at, lateral: -194 - at % 42, yaw: Math.PI / 2,
      scale: [1, .55 + (at % 210) / 280, 1] });
    rows.push({ piece: 'office_mid', at: at + 35, lateral: -154, yaw: Math.PI / 2, scale: [.84, .76, .72] });
  }
  for (const [start, end, spacing] of [[640, 795, 112], [1420, 3080, 76], [3540, 4480, 106],
    [4680, 4850, 82], [5335, 6090, 98], [6350, 8890, 126], [9190, 10_180, 116]]) {
    for (let at = start, index = 0; at < end; at += spacing, index++) {
      const side = (at >= 3360 && at <= 4600) || index % 3 === 1 ? 1 : -1;
      const scale = .86 + .19 * Math.sin(at * .034);
      rows.push({ piece: 'street_tree', at, lateral: side * 18.75, yaw: Math.sin(at), scale: [scale, 1.05, scale] });
      rows.push({ piece: 'street_tree', at: at + 13, lateral: side * 28, yaw: Math.cos(at),
        scale: [scale * 1.15, 1.17, scale * 1.15], highOnly: true });
    }
  }
  for (const at of [3508, 3570, 3640, 3760, 4150, 4460]) {
    rows.push({ piece: 'street_tree', at, lateral: -22.4, scale: [.62, .44, .62] });
  }
  // Frame the plaza with low greenery and keep the background city behind the tower.
  for (let at = 3440; at <= 4460; at += 53) {
    const spread = .86 + .16 * Math.sin(at * .027);
    rows.push({ piece: 'street_tree', at, lateral: -38 - 9 * Math.sin(at * .019),
      yaw: at * .1, scale: [spread, .88, spread] });
    rows.push({ piece: 'street_tree', at: at + 18, lateral: -65 - 8 * Math.cos(at * .017),
      yaw: at * .13, scale: [spread, 1.08, spread], highOnly: true });
  }
  for (let at = 3450; at <= 4290; at += 93) {
    rows.push({ piece: 'office_mid', at, lateral: -213 - 23 * Math.sin(at * .008), yaw: Math.PI / 2,
      scale: [.88, .39 + .14 * Math.cos(at * .031), .85] });
  }
  addTokyoStreetDensity(rows);
  addTokyoShopBicycles(rows);
  const road = profileRoad('tokyo')!;
  const clearRows = rows.filter(clearsTokyoShortcuts);

  const alley = TOKYO_SHORTCUTS[0];
  for (let at = 2140, plot = 0; at < 2645; at += 18, plot++) {
    if (plot % 7 === 6) continue;
    for (const side of [-1, 1]) {
      const lateral = side * (12 + Math.sin(plot * 2 + side));
      const { point, right } = tokyoShortcutFrame(alley, at);
      if (road.offset!(point.x + right[0] * lateral, point.z + right[2] * lateral, 26) < 24) continue;
      clearRows.push({ piece: frontages[(plot + (side > 0 ? 1 : 0)) % frontages.length]!, branch: 'A',
        at, lateral, yaw: -side * Math.PI / 2, scale: [1.05, .92 + .1 * Math.cos(plot), 1] });
    }
  }
  addTokyoViaductStreets(clearRows);
  for (const item of clearRows) groundTokyoItem(item);
  return clearRows;
}

const SHORTCUT_CLEARANCE = { office_mid: 20, office_tall: 23, retail_corner: 21,
  house_gable: 7, house_hip: 7, noren_shop: 7, street_tree: 3 };
/** Buildings and trees keep their radius clear of both shortcut corridors. */
export function clearsTokyoShortcuts(item: TokyoPlacement): boolean {
  const radius = SHORTCUT_CLEARANCE[item.piece as keyof typeof SHORTCUT_CLEARANCE];
  if (radius === undefined) return true;
  const [x, z] = profileRoad('tokyo')!.point(item.at, item.lateral);
  return !blocksTokyoShortcut(x, z, radius * Math.max(item.scale?.[0] ?? 1, item.scale?.[2] ?? 1));
}

/** Behind the inner sidewalk of the S/U return a piece stands on the graded courses, bank or platform at its lowest corner. */
export function groundTokyoItem(item: TokyoPlacement): void {
  if (item.branch || item.height !== undefined || item.lateral <= 21.9) return;
  if (item.at < TOKYO_WORKSITE.from || item.at > TOKYO_WORKSITE.to) return;
  const [x0, z0, x1, z1] = TOKYO_FOOTPRINTS[item.piece]?.[0] ?? [0, 0, 0, 0];
  const [sx, , sz] = item.scale ?? [1, 1, 1], cos = Math.cos(item.yaw ?? 0), sin = Math.sin(item.yaw ?? 0);
  let ground = tokyoWorksiteGround(item.at, item.lateral);
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const) {
    // Local z points back along the road, so a corner's station is `at` minus its rotated z.
    ground = Math.min(ground, tokyoWorksiteGround(item.at + sin * sx * x - cos * sz * z, item.lateral + cos * sx * x + sin * sz * z));
  }
  if (ground !== 0) item.height = ground; // a corner over the -0.12 m base ground sinks the piece, never floats it
}

function addStreetFrontages(rows: TokyoPlacement[]): void {
  const homes = [
    [[555, 'house_hip'], [579, 'house_hip'], [607, 'noren_shop'], [655, 'house_hip'], [698, 'noren_shop'],
      [769, 'noren_shop'], [804, 'house_hip'], [835, 'house_gable']],
    [[554, 'house_gable'], [579, 'house_hip'], [609, 'noren_shop'], [652, 'house_hip'], [727, 'noren_shop'],
      [757, 'noren_shop'], [814, 'house_hip'], [846, 'house_gable']],
  ] as const;
  for (const [index, frontages] of homes.entries()) {
    const side = index === 0 ? -1 : 1;
    for (const [plot, [at, piece]] of frontages.entries()) {
      // Forecourt slabs stop behind the tactile strip (17.35-17.68 m) so the guidance paving stays visible.
      rows.push({ piece, at, lateral: side * (22.9 + (plot % 3) * .65), yaw: -side * Math.PI / 2,
        scale: [1.04 + (plot % 2) * .08, .91 + (plot % 3) * .06, 1] });
    }
  }
  for (const [at, side] of [[576, -1], [603, 1], [659, -1], [753, -1], [761, 1], [814, 1], [844, -1],
    [3484, -1], [3570, -1], [3720, -1], [3840, -1], [3970, -1], [4110, -1], [4240, -1], [4420, -1],
    [4694, -1], [4732, 1], [4781, 1], [5357, -1], [5418, 1]] as const) {
    rows.push({ piece: 'street_planter', at, lateral: side * 20.1, yaw: -side * Math.PI / 2, highOnly: true });
  }
  // The fence runs along the upper retaining-course cap; gate gaps every ninth panel. On the inner
  // curve a panel shortens to the chord to the next post, so neighbours never cut into each other.
  const road = profileRoad('tokyo')!;
  for (let at = 3775, plot = 0; at < 4500; at += 15, plot++) {
    if (plot % 9 === 8) continue;
    const [ax, az] = road.point(at, 23.3), [bx, bz] = road.point(at + 15, 23.3);
    rows.push({ piece: 'work_site_fence', at, lateral: 23.3, highOnly: true,
      scale: [1, 1, Math.min(1, Math.hypot(bx - ax, bz - az) / 13.9)] });
  }
  // Site offices, lamp masts and cones stand on the platform between the service halls.
  for (const [plot, at] of [3820, 3955, 4085, 4200, 4320, 4440].entries()) {
    rows.push({ piece: 'work_site_props', at, lateral: 33.5, yaw: (plot % 3 - 1) * .08, highOnly: true,
      scale: [1, 1, .94 + (plot % 3) * .06] });
  }
  // Infill keeps both crossing approaches a connected two-storey street wall; the alley mouths stay open.
  for (const [side, stations] of [[-1, [567, 593, 620, 644, 668, 683, 711, 723, 735, 747, 758, 781, 792, 819, 847]],
    [1, [566, 594, 621, 636, 664, 676, 689, 702, 714, 739, 769, 802, 830, 858]]] as const) {
    for (const [plot, at] of stations.entries()) {
      const piece = (['house_gable', 'noren_shop', 'house_hip'] as const)[(plot + (side > 0 ? 1 : 0)) % 3]!;
      rows.push({ piece, at, lateral: side * (22.9 + (plot % 4) * .4), yaw: -side * Math.PI / 2, highOnly: true,
        scale: [.98 + (plot % 3) * .05, .84 + (plot % 4) * .07, 1] });
    }
  }
  for (const [at, lateral] of [[4824, -24], [4864, -22], [5311, 22.5], [5367, 21.8]] as const) {
    rows.push({ piece: 'station_bicycle_rack', at, lateral, yaw: -Math.sign(lateral) * Math.PI / 2, highOnly: true });
    // A shelter over each rack but the last (under the shop eave at 5370 m). 4% taller, so that on the sloping west
    // forecourt its roof band starts above the rack's band and the clearance pass leaves the rack under it.
    if (at < 5367) rows.push({ piece: 'station_bicycle_shed', at, lateral, yaw: -Math.sign(lateral) * Math.PI / 2, scale: [1, 1.04, 1], highOnly: true });
  }
}

// Plans the Tokyo street infrastructure (src/tokyo-street-infra-plan.ts ships the result as a table; regenerate it
// with `node assets-src/tokyo-street-infra/plan.mjs`). Every piece stands on the kerb or pavement (lateral
// 16.13..21.9), outside the car reach, clear of the shortcuts, tunnels, side-street mouths and rail bridges, and cuts
// into nothing: the kit on every tier and every streamed prop and detail as any tier draws it.
import { RACE_TRACKS } from './race-tracks.ts';
import { createClashIndex, footprintBoxes, placedSlabs } from './tokyo-clash.ts';
import { tokyoLayout } from './tokyo-clearance.ts';
import { isTokyoStationDistrict, TOKYO_CROSSING, TOKYO_SIDE_STREETS } from './tokyo-layout.ts';
import { tokyoRailBridges } from './tokyo-rail-bridge.ts';
import { blocksTokyoShortcut } from './tokyo-shortcuts.ts';
import { TOKYO_WORKSITE } from './tokyo-worksite.ts';
import { infraHeight, TOKYO_INFRA_BOXES, TOKYO_INFRA_FLAT, tokyoInfraSlabs, type TokyoInfraItem, type TokyoInfraPiece } from './tokyo-street-infra-plan.ts';
import { profileRoad } from './track-profile-road.ts';
import { landmarkSafePlan } from './world-tour-scene.js';
import { detailSetPlan, SCENERY_CHUNK_METRES, tokyoPropSlabs } from './world-tour-scenery.js';

const KERB = 16.08;
const ENCLOSED = RACE_TRACKS.tokyo.sections.filter(s => s.type === 'tunnel' || s.type === 'boost-tunnel');
const POLE_DISTRICTS = [[535, 860], [1376, 3080], [4630, 5450], [7150, 8150]] as const;
const GUARD_RUNS = [[806, 846], [1354, 1400], [5404, 5446], [6094, 6140], [8174, 8216], [8904, 8950]] as const;
const BUS_STOPS = [[1500, 1], [1720, -1], [2200, 1], [2960, -1], [7400, 1], [9300, -1]] as const;
const BUS_SHIFTS = [0, 8, -8, 16, -16, 24, -24, 32, -32, 40, -40];
const UNPLACED = new Set(['tower', 'tower_far', 'commuter_car']);

const reach = (piece: TokyoInfraPiece) => Math.max(...TOKYO_INFRA_BOXES[piece].flatMap(b => [b[0], b[2], b[3], b[5]].map(Math.abs)));
const enclosed = (at: number, margin: number) => ENCLOSED.some(s => at > s.from - margin && at < s.to + margin);
const bridged = (at: number, margin: number) => tokyoRailBridges().some(row => at > row.from - margin && at < row.to + margin);
const mouth = (at: number, side: number, margin: number) =>
  TOKYO_SIDE_STREETS.some(link => link.side === side && at > link.from - margin && at < link.to + margin);
const worksite = (at: number) => at > TOKYO_WORKSITE.from - 20 && at < TOKYO_WORKSITE.to + 20;

function blockers() {
  const index = createClashIndex<string>();
  for (const item of tokyoLayout()) if (!UNPLACED.has(item.piece)) index.add(placedSlabs(item, footprintBoxes(item.piece)), item.piece);
  type Streamed = Parameters<typeof tokyoPropSlabs>[0] & { kind: string };
  // A rail line's run-on spans lie away from the road or over it at a bridge, where nothing is planned (bridged()).
  for (let chunk = 0; chunk * SCENERY_CHUNK_METRES <= RACE_TRACKS.tokyo.length; chunk++) {
    for (const item of landmarkSafePlan('tokyo', chunk, false, true) as Streamed[]) index.add(tokyoPropSlabs(item), item.kind);
    // A detail the scene's blocker moves may go to the other kerb: both spots count.
    for (const item of detailSetPlan('tokyo', chunk, 'high', null, true) as Streamed[]) {
      for (const spot of [item, { ...item, side: -item.side }]) index.add(tokyoPropSlabs(spot), spot.kind);
    }
  }
  return index;
}

const item = (piece: TokyoInfraPiece, at: number, lateral: number, yaw = lateral > 0 ? 0 : Math.PI): TokyoInfraItem =>
  ({ piece, at, lateral, yaw, height: infraHeight(piece) });
/** Choices in placement order; each holds alternative groups, the first clear group stands whole. */
function candidates(): TokyoInfraItem[][][] {
  const out: TokyoInfraItem[][][] = [];
  const add = (piece: TokyoInfraPiece, at: number, lateral: number, yaw?: number) => out.push([[item(piece, at, lateral, yaw)]]);
  // The crossing: a far-side mast for each direction, pedestrian heads facing across, tactile pads at the crosswalks.
  add('signal_mast', TOKYO_CROSSING + 22, 16.4);
  add('signal_mast', TOKYO_CROSSING - 22, -16.4);
  add('ped_signal', TOKYO_CROSSING - 19.2, 16.6, -Math.PI / 2);
  add('ped_signal', TOKYO_CROSSING + 19.5, -16.6, Math.PI / 2);
  for (const at of [TOKYO_CROSSING - 16, TOKYO_CROSSING + 16]) for (const side of [-1, 1]) add('tactile_pad', at, side * 16.65);
  // Side-street mouths: the kerb turns into the alley on both corners; mirrors on the far kerb show the alley.
  for (const link of TOKYO_SIDE_STREETS) {
    const [first, last] = link.side > 0 ? ['kerb_return_ahead', 'kerb_return_behind'] as const : ['kerb_return_behind', 'kerb_return_ahead'] as const;
    add(first, link.from, link.side * KERB);
    add(last, link.to, link.side * KERB);
    const mid = (link.from + link.to) / 2, far = -link.side;
    add('curve_mirror', mid - 2, far * 16.9, far * -Math.PI / 4);
    add('curve_mirror', mid + 2, far * 16.9, far * -3 * Math.PI / 4);
  }
  // Utility poles every 36 m per kerb (staggered 18 m), a cabinet on the pavement by every third.
  for (const side of [1, -1]) {
    let n = 0;
    for (const [from, to] of POLE_DISTRICTS) {
      for (let at = from + (side > 0 ? 0 : 18); at < to; at += 36) {
        if ((at > 660 && at < 770) || mouth(at, side, 10) || enclosed(at, 40) || isTokyoStationDistrict(at) || worksite(at)) continue;
        const pole = item('utility_pole', at, side * 16.9);
        out.push(n++ % 3 === 2 ? [[pole, item('utility_box', at + 3, side * 21.2)], [pole]] : [[pole]]);
      }
    }
  }
  for (const [at, side] of BUS_STOPS) {
    out.push(BUS_SHIFTS.map(dx => [item('bus_shelter', at + dx, side * 19), item('bus_stop_sign', at + dx - side * 3, side * 16.8)]));
  }
  for (const [from, to] of GUARD_RUNS) for (let at = from + 2; at + 2 <= to; at += 4) for (const side of [-1, 1]) add('guardrail_w', at, side * 16.6);
  // First left alley. The drain ends before the curb return and the rail stands on the sidewalk.
  add('corner_drain_guard', 621.8, -16.5);
  return out;
}

/** The placement plan: per choice, the first group clear of the shortcuts, bridges and everything already standing. */
export function planTokyoStreetInfra(): TokyoInfraItem[] {
  const index = blockers(), road = profileRoad('tokyo')!, plan: TokyoInfraItem[] = [];
  const clear = (item: TokyoInfraItem) => {
    const [x, z] = road.point(item.at, item.lateral);
    return !blocksTokyoShortcut(x, z, reach(item.piece)) && !bridged(item.at, 6) && !enclosed(item.at, 4) &&
      (TOKYO_INFRA_FLAT.has(item.piece) || !index.clash(tokyoInfraSlabs(item)));
  };
  for (const choice of candidates()) {
    const group = choice.find(alternative => alternative.every(clear));
    if (!group) continue;
    for (const item of group) if (!TOKYO_INFRA_FLAT.has(item.piece)) index.add(tokyoInfraSlabs(item), item.piece);
    plan.push(...group);
  }
  return plan;
}

// Tokyo street infrastructure (assets-src/tokyo-street-infra): the pieces, their clash boxes, the shipped placement
// table, the wires between the utility poles and the crossing's signal phase. Drawn by src/tokyo-street-infra.ts.
// The table is what src/tokyo-street-infra-planner.ts plans (tests/tokyo-street-infra-plan.test.js keeps them equal;
// planning walks every streamed chunk, seconds of load the race should not pay twice).
import { Object3D, Vector3 } from 'three';
import { placedSlabs, type LocalBox, type Slab } from './tokyo-clash.ts';
import { createTokyoPlacer } from './tokyo-placement.ts';
import { TOKYO_STREET_INFRA_ROWS } from './tokyo-street-infra-plan-data.ts';

export type TokyoInfraPiece = 'signal_mast' | 'ped_signal' | 'curve_mirror' | 'utility_pole' | 'bus_shelter' |
  'bus_stop_sign' | 'utility_box' | 'guardrail_w' | 'corner_drain_guard' | 'tactile_pad' | 'kerb_return_ahead' | 'kerb_return_behind';
export type TokyoInfraItem = { piece: TokyoInfraPiece; at: number; lateral: number; yaw: number; height: number };

/** Clash boxes per piece at yaw 0 on the right kerb (local -X to the road), from the GLB node bounds (bounds.json). */
export const TOKYO_INFRA_BOXES: Record<TokyoInfraPiece, readonly LocalBox[]> = {
  signal_mast: [[-.25, 0, -.25, .405, 5.3, .37], [-5.01, 5.3, -.25, .405, 7.06, .37]], // pole, then arm and heads
  ped_signal: [[-.47, 0, -.17, .17, 3.64, .17]],
  curve_mirror: [[-.4575, 0, -.13, .4575, 3.2709, .135]],
  utility_pole: [[-.25, 0, -.2378, .25, 7.5, .3001], [-.8001, 7.5, -.2378, .8001, 11.05, .3001]], // shaft, crossarm
  bus_shelter: [[-1, 0, -1.9, .8, 2.72, 1.9]],
  bus_stop_sign: [[-.21, 0, -.1807, .21, 2.3, .1807]],
  utility_box: [[-.34, 0, -.55, .34, 1.48, .55]],
  guardrail_w: [[-.2, 0, -2, .07, .95, 2]],
  corner_drain_guard: [[-.67, 0, -2.6, -.45, .034, 2.6], [-.1, .125, -1.45, .1, 1.125, 1.45]], // drain bed and rail
  tactile_pad: [[-.3, 0, -.6, .3, .022, .6]],
  kerb_return_ahead: [[0, 0, -.27, 5.8, .135, 0]],
  kerb_return_behind: [[0, 0, 0, 5.8, .135, .27]],
};
export const TOKYO_INFRA_PIECES = Object.keys(TOKYO_INFRA_BOXES) as TokyoInfraPiece[];
/** Paving pieces: kept off the road, never clash-checked (they lie in the pavement and gutter). */
export const TOKYO_INFRA_FLAT: ReadonlySet<TokyoInfraPiece> = new Set(['tactile_pad', 'kerb_return_ahead', 'kerb_return_behind']);
export const TOKYO_INFRA_HIGH_ONLY: ReadonlySet<TokyoInfraPiece> = new Set(['corner_drain_guard']);
export type TokyoSignalLens = 'green' | 'amber' | 'red' | 'stop' | 'walk';
type LensNode = { piece: TokyoInfraPiece; box: LocalBox; lens: TokyoSignalLens; hex: string };
/** The signals' lens nodes (separate GLB nodes, lit by tokyoSignalPhase): box (bounds.json) and lit colour, so the
 *  fallback draws the lamps where the GLB has them. */
export const TOKYO_LENS_NODES: Record<string, LensNode> = {
  signal_mast_red: { piece: 'signal_mast', box: [-4.875, 5.505, .198, -4.585, 5.795, .228], lens: 'red', hex: '#ff3020' },
  signal_mast_amber: { piece: 'signal_mast', box: [-4.445, 5.505, .198, -4.155, 5.795, .228], lens: 'amber', hex: '#ffb020' },
  signal_mast_green: { piece: 'signal_mast', box: [-4.015, 5.505, .198, -3.725, 5.795, .228], lens: 'green', hex: '#20e0a0' },
  signal_mast_stop: { piece: 'signal_mast', box: [-.482, 2.7075, -.048, -.47, 2.925, .048], lens: 'stop', hex: '#ff3020' },
  signal_mast_walk: { piece: 'signal_mast', box: [-.482, 2.3775, -.055, -.47, 2.595, .055], lens: 'walk', hex: '#20e0a0' },
  ped_signal_stop: { piece: 'ped_signal', box: [-.422, 2.7075, -.048, -.41, 2.925, .048], lens: 'stop', hex: '#ff3020' },
  ped_signal_walk: { piece: 'ped_signal', box: [-.422, 2.3775, -.055, -.41, 2.595, .055], lens: 'walk', hex: '#20e0a0' },
};
/** Pavement top and gutter floor (src/tokyo-streets.ts profile): pieces stand on the first, kerb returns on the second. */
export const infraHeight = (piece: TokyoInfraPiece) => piece.startsWith('kerb_return') || piece === 'corner_drain_guard' ? -.15 : -.025;

let plan: TokyoInfraItem[] | undefined;
/** The shipped placement plan. */
export const tokyoStreetInfraPlan = (): readonly TokyoInfraItem[] => plan ??= TOKYO_STREET_INFRA_ROWS
  .map(([piece, at, lateral, yaw]) => ({ piece, at, lateral, yaw, height: infraHeight(piece) }));

const place = createTokyoPlacer(), dummy = new Object3D(), pin = new Vector3();
/** World slabs of an infrastructure item, in the same road-frame basis as the kit and the streamed props. */
export const tokyoInfraSlabs = (item: TokyoInfraItem): Slab[] => placedSlabs(item, TOKYO_INFRA_BOXES[item.piece]);

const PINS = [-.7, -.25, .25, .7], PIN_TOP = 10.7, WIRE_SAMPLES = 7, MAX_SPAN = 45;
/** Line-segment point pairs of the wires between consecutive poles on one kerb (at most 45 m apart), sagging as the
 *  district's house-pole cables do (src/tokyo-utility-cables.ts). */
export function tokyoInfraCables(items: readonly TokyoInfraItem[] = tokyoStreetInfraPlan(), lane: readonly TokyoInfraItem[] = []): number[][][] {
  const runs: number[][][] = [];
  const crossarm = (item: TokyoInfraItem, x: number) => {
    place(dummy, item);
    return pin.set(x, PIN_TOP, 0).applyMatrix4(dummy.matrix).clone();
  };
  const addSpan = (from: TokyoInfraItem, to: TokyoInfraItem, spacing: number) => {
    if (spacing > MAX_SPAN) return;
    for (const x of PINS) {
      const a = crossarm(from, x), b = crossarm(to, x), points: number[][] = [];
      for (let step = 0; step < WIRE_SAMPLES - 1; step++) {
        for (const t of [step / (WIRE_SAMPLES - 1), (step + 1) / (WIRE_SAMPLES - 1)]) {
          const p = a.clone().lerp(b, t);
          p.y -= .026 * spacing * 4 * t * (1 - t);
          points.push(p.toArray());
        }
      }
      runs.push(points);
    }
  };
  for (const side of [-1, 1]) {
    const poles = items.filter(item => item.piece === 'utility_pole' && Math.sign(item.lateral) === side).sort((a, b) => a.at - b.at);
    for (let i = 1; i < poles.length; i++) addSpan(poles[i - 1]!, poles[i]!, poles[i]!.at - poles[i - 1]!.at);
  }
  if (lane.length === 2) addSpan(lane[0]!, lane[1]!, Math.abs(lane[0]!.lateral - lane[1]!.lateral));
  return runs;
}

/** Seconds per signal cycle. Vehicle green 0-18, amber 18-21, red 21-46; walk 23-39, flashing walk 39-44 (0.5 s),
 *  so walk shows only on vehicle red with 2 s of all-red either side. Works for negative (countdown) time. */
export const TOKYO_SIGNAL_CYCLE = 46;
export type TokyoSignalPhase = { vehicle: 'green' | 'amber' | 'red'; walk: 'walk' | 'stop' | 'dark' };
/** The crossing's lamps at a time; `steady` (reduced motion) shows the flashing walk lit; `out` is reused per frame. */
export function tokyoSignalPhase(time: number, steady = false, out: TokyoSignalPhase = { vehicle: 'red', walk: 'stop' }): TokyoSignalPhase {
  const t = Number.isFinite(time) ? ((time % TOKYO_SIGNAL_CYCLE) + TOKYO_SIGNAL_CYCLE) % TOKYO_SIGNAL_CYCLE : 0;
  out.vehicle = t < 18 ? 'green' : t < 21 ? 'amber' : 'red';
  out.walk = t >= 23 && t < 39 ? 'walk' : t >= 39 && t < 44 ? (steady || Math.floor((t - 39) / .5) % 2 === 0 ? 'walk' : 'dark') : 'stop';
  return out;
}

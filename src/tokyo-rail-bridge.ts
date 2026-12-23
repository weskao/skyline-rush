// Every streamed Tokyo rail line that reaches into the road bridges it (owner, 2026-12-07): one row per line gives
// the deck the physics carries a car on (a roof row, neon-roof.ts), the span the scene draws (tokyo-rail-line.js) and
// the train that runs the line on race time. Rules: .claude/rules/world-tour.md, drivable-structures.md.
import { RACE_TRACKS } from './race-tracks.ts';
import { seededRng } from './rng.ts';
import { TOKYO_TRAIN, tokyoTrainParts, TOKYO_SERVICE_SPEED, TOKYO_TRAIN_GAP_MIN, TOKYO_TRAIN_GAP_RANGE } from './tokyo-layout.ts';
import { tokyoRunOn } from './tokyo-clearance.ts';
import { TOKYO_BRANCH_LIMIT, TOKYO_SHORTCUTS, tokyoShortcutFrame } from './tokyo-shortcuts.ts';
import { trackFrame } from './track-paths.ts';
import type { Roof } from './neon-roof.ts';
// Called at runtime only (world-tour-scene.js reaches this module through its own imports).
import { landmarkSafePlan } from './world-tour-scene.js';
import { inTokyoBore, isSolidProp, PROP_REACH, SCENERY_CHUNK_METRES } from './world-tour-scenery.js';

type Streamed = { distance: number; side: number; offset: number; kind: string; size: number };
// Size-1 measures of the two line models, the same on the kit and the fallback (tokyo-rail-line.js draws both from
// here): deck top, half width of the prop's own span, half length of its train, the train's body.
const SHAPES = {
  train: { deck: 8.55, half: 19, pitch: 18.71, car: 18.15, tall: 3.45, back: -2.05, front: 1.7 },
  'rail-viaduct': { deck: 17, half: 13, pitch: 24.6, car: 24, tall: 5, back: -2, front: 2 },
} as const;
/** Size-1 slab and girder depth under the deck top, and the parapet over it (a wall on the approach face). */
export const BRIDGE_DEPTH = 1.4, BRIDGE_RAIL = .6;
const MAX_FLIGHT = 12, CAR_HEIGHT = 1.2; // game.js; not imported (game.js reaches this module through neon-roof.ts)
/** m/s of every line train (90 km/h, as the deck train). */
export const TOKYO_LINE_SPEED = TOKYO_SERVICE_SPEED;

export type TokyoRailBridge = {
  index: number; at: number; side: number; kind: 'train' | 'rail-viaduct'; size: number; offset: number;
  /** Road distances of the deck's approach face and open end. */ from: number; to: number;
  /** Deck top and drawn underside (m above the road). */ height: number; under: number;
  /** Lateral of the prop's road-side edge, and of the line's two drawn ends. */ near: number; lo: number; hi: number;
  /** A deck under the 12 m flight maximum is drivable; its train is solid. */ solid: boolean;
  /** Half length of the train, its cars' centres from its own centre, one car's length and body height (m). */
  half: number; cars: readonly number[]; carLength: number; tall: number;
  /** Whether the line runs on past the far kerb (else the bridge ends on its own abutment there). */ across: boolean;
};

const inTunnel = (item: Streamed) => inTokyoBore(item.distance);
let rows: TokyoRailBridge[] | undefined;
/** The bridged lines of the authored course, by distance: every solid `train` / `rail-viaduct` outside a tunnel. */
export function tokyoRailBridges(): readonly TokyoRailBridge[] {
  if (rows) return rows;
  const found: TokyoRailBridge[] = [];
  for (let chunk = 0; chunk * SCENERY_CHUNK_METRES <= RACE_TRACKS.tokyo.length; chunk++) {
    for (const item of landmarkSafePlan('tokyo', chunk) as Streamed[]) {
      if ((item.kind !== 'train' && item.kind !== 'rail-viaduct') || !isSolidProp(item) || inTunnel(item)) continue;
      const shape = SHAPES[item.kind], { size, side } = item, centre = side * item.offset, far = -side * PROP_REACH;
      const ends = [centre - shape.half * size, centre + shape.half * size, far];
      for (const dx of tokyoRunOn(item)) ends.push(centre + (dx - shape.half) * size, centre + (dx + shape.half) * size);
      const lo = Math.min(...ends), hi = Math.max(...ends), height = shape.deck * size;
      found.push({
        index: 0, at: item.distance, side, kind: item.kind, size, offset: item.offset,
        from: item.distance + shape.back * size - 1.8 * size, to: item.distance + shape.front * size + 1.8 * size,
        height, under: height - BRIDGE_DEPTH * size, near: centre - side * shape.half * size, lo, hi, solid: height < MAX_FLIGHT,
        half: ((TOKYO_TRAIN.cars - 1) * shape.pitch + shape.car) * size / 2,
        cars: Array.from({ length: TOKYO_TRAIN.cars }, (_, i) => (i - (TOKYO_TRAIN.cars - 1) / 2) * shape.pitch * size),
        carLength: shape.car * size, tall: shape.tall * size,
        across: side > 0 ? lo < far - 1 : hi > far + 1,
      });
    }
  }
  found.sort((a, b) => a.at - b.at).forEach((row, index) => { row.index = index; });
  return rows = found;
}
/** The bridge of a streamed item of the authored course, if it is one. */
export const tokyoRailBridge = (item: { distance: number; kind: string }): TokyoRailBridge | undefined =>
  item.kind === 'train' || item.kind === 'rail-viaduct' ? tokyoRailBridges().find(row => row.at === item.distance) : undefined;

// Each line has its own 3–9 s gap and direction from the layout seed; a pass runs the whole drawn line.
// Phases step by the golden ratio along the road from a seeded offset, so neighbouring lines never start together.
// Four numbers per line, rebuilt only when
// the seed changes (one race, one seed).
const GOLDEN = .6180339887498949;
let seedOf = Number.NaN, plan = new Float64Array(0);
function schedule(seed: number) {
  if (seed === seedOf) return;
  const lines = tokyoRailBridges();
  if (plan.length !== lines.length * 4) plan = new Float64Array(lines.length * 4);
  const offset = seededRng(seed, 'tokyo-line-phase')();
  for (const row of lines) {
    const rng = seededRng(seed, `tokyo-line:${row.at}`);
    const pass = (row.hi - row.lo + 2 * row.half) / TOKYO_LINE_SPEED;
    const slot = pass + TOKYO_TRAIN_GAP_MIN + TOKYO_TRAIN_GAP_RANGE * rng();
    plan.set([slot * ((row.index * GOLDEN + offset) % 1), slot, pass, rng() < .5 ? 1 : -1], row.index * 4);
  }
  seedOf = seed;
}
/** Lateral (m from the road centre) of the line's train centre at race time `time`; NaN while the line is empty. */
export function tokyoLineTrainCentre(row: TokyoRailBridge, seed: number, time: number): number {
  schedule(seed);
  const i = row.index * 4, slot = plan[i + 1]!, remainder = (time + plan[i]!) % slot;
  const run = remainder < 0 ? remainder + slot : remainder;
  if (!Number.isFinite(run) || run >= plan[i + 2]!) return Number.NaN;
  return plan[i + 3]! > 0 ? row.lo - row.half + TOKYO_LINE_SPEED * run : row.hi + row.half - TOKYO_LINE_SPEED * run;
}
/** Signed lateral speed of the line's train (m/s). */
export const tokyoLineTrainDrift = (row: TokyoRailBridge, seed: number) => (schedule(seed), plan[row.index * 4 + 3]! * TOKYO_LINE_SPEED);

type Part = { from: number; to: number; left: number; right: number; bottom: number; top: number; kind: string; speed?: number; drift?: number; line?: TokyoRailBridge };
// Parked where no car ever is; left < right still holds for the checkpoint validation (as the deck train).
const AWAY = -1e4;
/**
 * Tokyo's solid parts for `roadObstacles`: a bridged train's old 12 m box ends at its deck (a car lands there), the
 * deck train, and one part per drivable line's train (parked; `moveTokyoLineTrains` runs a race's own copy).
 */
export function tokyoSolids(parts: Part[]): Part[] {
  const lines = tokyoRailBridges().filter(row => row.solid), out: Part[] = [];
  for (const part of parts) {
    const row = part.kind === 'train' ? lines.find(line => part.from > line.from - .5 && part.to < line.to + .5) : undefined;
    if (!row) out.push(part); else if (part.bottom < row.height) out.push({ ...part, top: Math.min(part.top, row.height) });
  }
  for (const row of lines) {
    const shape = SHAPES[row.kind];
    out.push({ from: row.at + shape.back * row.size, to: row.at + shape.front * row.size, left: AWAY, right: AWAY + 2 * row.half,
      bottom: row.height, top: row.height + row.tall, kind: 'line-train', drift: 0, line: row });
  }
  return out.concat(tokyoTrainParts() as Part[]);
}
/** Once per step: each line train's solid part follows race time across the road (`drift` m/s); away between passes. */
export function moveTokyoLineTrains(parts: readonly Part[], seed: number, time: number) {
  for (const part of parts) {
    const row = part.line!, centre = tokyoLineTrainCentre(row, seed, time);
    if (centre !== centre) { part.left = AWAY; part.right = AWAY + 2 * row.half; part.drift = 0; continue; }
    part.left = Math.max(row.lo, centre - row.half); part.right = Math.min(row.hi, centre + row.half);
    part.drift = tokyoLineTrainDrift(row, seed);
  }
}

let roofs: Roof[] | undefined;
/** One roof row per drivable deck (`race.roofs`): its approach face is a wall from the underside to the parapet top. */
export const tokyoBridgeRoofs = (): readonly Roof[] => roofs ??= tokyoRailBridges().filter(row => row.solid)
  .flatMap(row => [deckRoof(row, row.from, row.to, row.height, row.under), ...branchRoofs(row)]).sort((a, b) => a.from - b.from);
const deckRoof = (row: TokyoRailBridge, from: number, to: number, height: number, under: number, branch?: string): Roof => ({
  from, to, height, deck: height, railingTop: height + BRIDGE_RAIL * row.size,
  innerFrom: from, innerTo: to, faces: [from], under: under - CAR_HEIGHT, branch,
});
/**
 * The same deck where it is drawn over a shortcut: a branch car keeps the main road's odometer but drives beside it, so
 * the crossing has its own stations, and its heights are measured from the branch's road.
 */
function branchRoofs(row: TokyoRailBridge): Roof[] {
  const found: Roof[] = [], { point: o, forward: f, right: r } = trackFrame('tokyo', row.at), level = Math.hypot(f[0], f[2]);
  for (const branch of TOKYO_SHORTCUTS) {
    if (row.at < branch.from - 200 || row.at > branch.to + 200) continue; // nowhere near this branch
    let from = NaN, to = NaN, height = 0, under = Infinity;
    for (let at = branch.from; at < branch.to; at += .5) {
      const { point: p, right } = tokyoShortcutFrame(branch, at);
      for (const x of [-TOKYO_BRANCH_LIMIT, 0, TOKYO_BRANCH_LIMIT]) {
        const dx = p.x + right[0] * x - o.x, dz = p.z + right[2] * x - o.z;
        const along = (dx * f[0] + dz * f[2]) / level, lateral = dx * r[0] + dz * r[2];
        if (along < row.from - row.at || along > row.to - row.at || lateral < row.lo || lateral > row.hi) continue;
        if (!(from <= at)) from = at;
        to = at + .5; height = Math.max(height, o.y + row.height - p.y); under = Math.min(under, o.y + row.under - p.y);
      }
    }
    if (from <= to) found.push(deckRoof(row, from, to, height, under, branch.id));
  }
  return found;
}

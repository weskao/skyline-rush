import { TOKYO_RAIL_LINE, TOKYO_TRAIN, TOKYO_TRAIN_HALF, TOKYO_TRAIN_HALF_WIDTH, tokyoRailLateral, tokyoTrainHalfFrom, tokyoTrainParts } from './tokyo-layout.ts';
import { seededRng } from './rng.ts';
import { moveTokyoLineTrains } from './tokyo-rail-bridge.ts';

// Tokyo's deck train passes through (owner, 2026-12-06): each pass runs the whole line (TOKYO_RAIL_LINE, 300 m past
// both deck ends) at one steady speed, then the line is empty for 15–45 s (owner, 2026-12-07: a little more often than the first 20–60 s). Direction and gap come from the layout
// seed; where the train is depends on (seed, race.elapsed) only, never on any car.
const PARTS = tokyoTrainParts();
const LENGTH = PARTS.at(-1)!.to - PARTS[0]!.from;
/** m/s of every pass (72 km/h). */
export const TOKYO_TRAIN_SPEED = 20;
/** Seconds one pass occupies the line: head in at one end until tail out at the other. */
export const TOKYO_TRAIN_PASS = (TOKYO_RAIL_LINE.to - TOKYO_RAIL_LINE.from + LENGTH) / TOKYO_TRAIN_SPEED;
// Pass k starts at k·SLOT + 15·u_k (u_k in [0, 1)), so the empty line between two passes lasts 30 + 15·(u_k+1 − u_k):
// always within 15–45 s, and pass k−1 has always left before slot k begins.
const JITTER = 15, SLOT = TOKYO_TRAIN_PASS + 30;

export type TokyoTrainState = { head: number; tail: number; speed: number };

// One-entry memo of the current pass: the seeded stream (a closure) is built once per pass, not per step.
let memoSeed = Number.NaN, memoPass = Number.NaN, memoStart = 0, memoDir = 1;
function pass(seed: number, k: number) {
  if (seed !== memoSeed || k !== memoPass) {
    const rng = seededRng(seed, `tokyo-train:${k}`);
    memoStart = k * SLOT + JITTER * rng(); memoDir = rng() < .5 ? 1 : -1; memoSeed = seed; memoPass = k;
  }
}

/** The train at race time `time`: head (leading end), tail and signed speed, or null while the line is empty. */
export function tokyoTrainState(seed: number, time: number, out?: TokyoTrainState): TokyoTrainState | null {
  if (!Number.isFinite(time) || time < 0) return null;
  pass(seed, Math.floor(time / SLOT));
  const run = time - memoStart;
  if (run < 0 || run >= TOKYO_TRAIN_PASS) return null;
  const state = out ?? { head: 0, tail: 0, speed: 0 }, travel = TOKYO_TRAIN_SPEED * run;
  state.speed = memoDir * TOKYO_TRAIN_SPEED;
  state.head = memoDir > 0 ? TOKYO_RAIL_LINE.from + travel : TOKYO_RAIL_LINE.to - travel;
  state.tail = state.head - memoDir * LENGTH;
  return state;
}

const scratch: TokyoTrainState = { head: 0, tail: 0, speed: 0 };
/** Metres past the parked station (`tokyoTrainParts(shift)`) at race time `time`; NaN while the line is empty. */
export function tokyoTrainShift(seed: number, time: number) {
  const state = tokyoTrainState(seed, time, scratch);
  return state ? Math.min(state.head, state.tail) - PARTS[0]!.from : Number.NaN;
}

type Prop = { from: number; to: number; left: number; right: number; kind?: string; bottom?: number; speed?: number };
// An untouchable part keeps its stations (so race.props stays sorted) but stands 10 km left of the road, where no car
// ever is; left < right still holds for the checkpoint validation.
const AWAY = -1e4;

/** A race's own copy of `props` whose deck-train parts follow race time. The shared cache is never touched. */
export function movingTokyoTrain<P extends Prop>(shared: readonly P[], seed: number) {
  const isTrain = (p: P) => p.kind === 'train' && p.bottom === TOKYO_TRAIN.height;
  const props = shared.map(p => (isTrain(p) || p.kind === 'line-train' ? { ...p } : p));
  const lines = props.filter(p => p.kind === 'line-train'); // the trains on the bridged lines: lateral only, stations fixed
  const train = props.filter(isTrain);
  if (train.length !== PARTS.length) throw new Error(`Tokyo deck train: ${train.length} parts, expected ${PARTS.length}`);
  train.sort((a, b) => a.from - b.from);
  const index = train.map(p => props.indexOf(p));
  // Object fields, not closure lets: V8 boxes a double written to a closure slot (16 B per step), not to a field.
  // shift Infinity: never applied (tokyoTrainShift is finite or NaN), so move(0) always writes.
  const at = { shift: Infinity, placed: 0, speed: 0 };
  // Takes the race (its `elapsed`), not a number: a double passed to this non-inlined call was boxed, 16 B per step.
  const move = (clock: { elapsed: number }) => {
    moveTokyoLineTrains(lines as unknown as Parameters<typeof moveTokyoLineTrains>[0], seed, clock.elapsed);
    // tokyoTrainShift, inlined: a double returned from a call that V8 does not inline is boxed (16 B per step).
    const state = tokyoTrainState(seed, clock.elapsed, scratch), moving = state !== null;
    const next = moving ? Math.min(state.head, state.tail) - PARTS[0]!.from : Number.NaN;
    if (moving ? next === at.shift : at.shift !== at.shift) return;
    at.shift = next;
    const placed = next;
    at.speed = moving ? scratch.speed : 0;
    if (moving && next !== at.placed) {
      const forward = next > at.placed;
      at.placed = next;
      // Keep firstProp's order by stepping only the train's own parts past their neighbours, lead part first, so a
      // part never meets another (they all move together). The rest of the array was sorted and stays so.
      for (let n = 0; n < train.length; n++) {
        const k = forward ? train.length - 1 - n : n, part = train[k]!;
        part.from = tokyoTrainHalfFrom(k, placed); part.to = part.from + TOKYO_TRAIN_HALF;
        let i = index[k]!;
        if (forward) while (i + 1 < props.length && props[i + 1]!.from < part.from) { props[i] = props[i + 1]!; props[++i] = part; }
        else while (i > 0 && props[i - 1]!.from > part.from) { props[i] = props[i - 1]!; props[--i] = part; }
        index[k] = i;
      }
    }
    for (const part of train) {
      const mid = (part.from + part.to) / 2;
      if (!moving || mid < TOKYO_RAIL_LINE.from || mid > TOKYO_RAIL_LINE.to) {
        part.left = AWAY; part.right = AWAY + 2 * TOKYO_TRAIN_HALF_WIDTH; part.speed = 0; continue;
      }
      const a = tokyoRailLateral(part.from), b = tokyoRailLateral(part.to); // monotonic over one part: ends bound it
      part.left = Math.min(a, b) - TOKYO_TRAIN_HALF_WIDTH; part.right = Math.max(a, b) + TOKYO_TRAIN_HALF_WIDTH; part.speed = at.speed;
    }
  };
  move({ elapsed: 0 });
  return { props, move };
}

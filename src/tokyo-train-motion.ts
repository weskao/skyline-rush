import { TOKYO_RAIL, TOKYO_TRAIN, TOKYO_TRAIN_HALF, tokyoTrainHalfFrom, tokyoTrainParts } from './tokyo-layout.ts';

// Tokyo's deck train runs on the race clock (race.elapsed, fixed 60 Hz), never on where the car is: wait at its
// station, run up the deck, wait, run back. The race starts with it at the station it was always parked at.
const DWELL = 10, RUN = 22, CYCLE = 2 * (DWELL + RUN);
const PARTS = tokyoTrainParts();
/** Metres the train runs: its head stops 10 m short of the deck's open end, so its 9 m headlight pool stays on the deck. */
export const TOKYO_TRAIN_RUN = TOKYO_RAIL.to - 10 - PARTS[PARTS.length - 1]!.to;

const ease = (u: number) => u * u * (3 - 2 * u);

/** Metres past `TOKYO_TRAIN.at` at race time `time`; the same time is always the same place. */
export function tokyoTrainShift(time: number) {
  if (!Number.isFinite(time) || time <= 0) return 0;
  const t = time % CYCLE;
  if (t < DWELL) return 0;
  if (t < DWELL + RUN) return TOKYO_TRAIN_RUN * ease((t - DWELL) / RUN);
  if (t < 2 * DWELL + RUN) return TOKYO_TRAIN_RUN;
  return TOKYO_TRAIN_RUN * (1 - ease((t - 2 * DWELL - RUN) / RUN));
}

type Prop = { from: number; to: number; kind?: string; bottom?: number };

/** A race's own copy of `props` whose deck-train parts follow race time. The shared cache is never touched. */
export function movingTokyoTrain<P extends Prop>(shared: readonly P[]) {
  const props = shared.map(p => (p.kind === 'train' && p.bottom === TOKYO_TRAIN.height ? { ...p } : p));
  const train = props.filter(p => p.kind === 'train' && p.bottom === TOKYO_TRAIN.height);
  if (train.length !== PARTS.length) throw new Error(`Tokyo deck train: ${train.length} parts, expected ${PARTS.length}`);
  train.sort((a, b) => a.from - b.from);
  const index = train.map(p => props.indexOf(p));
  let shift = 0;
  return {
    props,
    move(time: number) {
      const next = tokyoTrainShift(time);
      if (next === shift) return;
      const forward = next > shift;
      shift = next;
      // Keep firstProp's order by stepping only the train's own parts past their neighbours, lead part first, so a
      // part never meets another (they all move together). The rest of the array was sorted and stays so.
      for (let n = 0; n < train.length; n++) {
        const k = forward ? train.length - 1 - n : n, part = train[k]!;
        part.from = tokyoTrainHalfFrom(k, shift); part.to = part.from + TOKYO_TRAIN_HALF;
        let i = index[k]!;
        if (forward) while (i + 1 < props.length && props[i + 1]!.from < part.from) { props[i] = props[i + 1]!; props[++i] = part; }
        else while (i > 0 && props[i - 1]!.from > part.from) { props[i] = props[i - 1]!; props[--i] = part; }
        index[k] = i;
      }
    },
  };
}

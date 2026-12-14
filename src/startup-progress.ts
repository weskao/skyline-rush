// The startup rail's motion as plain data, so its never-rewind contract can be unit tested.
// A segment eases the fill from `from` to `to`, starting at document-timeline time `start`.

export type Easing = readonly [x1: number, y1: number, x2: number, y2: number];
export type ProgressSegment = {
  readonly from: number;
  readonly to: number;
  readonly start: number;
  readonly duration: number;
  readonly easing: Easing;
};
export type ProgressStage = { readonly ceiling: number; readonly duration: number; readonly milestone: number; readonly easing: Easing };

export const RAIL_START = .03;
const RAIL_EASING: Easing = [.24, .65, .45, 1];
const SETTLE_EASING: Easing = [0, 0, .58, 1]; // CSS ease-out

// Ceilings are visual only: a stage eases toward its ceiling and waits there. Only a successful
// first frame (stage 3) completes the rail. Reduced motion jumps to each milestone instead.
export const STARTUP_PROGRESS: readonly ProgressStage[] = [
  { ceiling: .63, duration: 8500, milestone: .23, easing: RAIL_EASING },
  { ceiling: .81, duration: 2100, milestone: .64, easing: RAIL_EASING },
  { ceiling: .94, duration: 2600, milestone: .83, easing: RAIL_EASING },
  { ceiling: 1, duration: 220, milestone: 1, easing: SETTLE_EASING },
];

export const easingCss = (easing: Easing) => `cubic-bezier(${easing.join(',')})`;

const bezier = (p1: number, p2: number, t: number) => 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3;

/** Parametric t at which the curve's x reaches `u` (x is monotonic for every CSS timing curve). */
function solveT([x1, , x2]: Easing, u: number) {
  let low = 0, high = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (bezier(x1, x2, mid) < u) low = mid; else high = mid;
  }
  return (low + high) / 2;
}

export const ease = (easing: Easing, u: number) => u <= 0 ? 0 : u >= 1 ? 1 : bezier(easing[1], easing[3], solveT(easing, u));

/** Min and max over [t0, 1] of a cubic Bézier coordinate's derivative, a quadratic in t. */
function derivativeRange(p1: number, p2: number, t0: number) {
  const a = 9 * p1 - 9 * p2 + 3, b = 6 * p2 - 12 * p1, c = 3 * p1;
  const at = (t: number) => (a * t + b) * t + c;
  const points = [at(t0), at(1)];
  const vertex = a === 0 ? -1 : -b / (2 * a);
  if (vertex > t0 && vertex < 1) points.push(at(vertex));
  return [Math.min(...points), Math.max(...points)] as const;
}

/** Fill value of a segment at a timeline time. */
export function progressAt(segment: ProgressSegment, time: number) {
  const u = segment.duration > 0 ? (time - segment.start) / segment.duration : 1;
  return segment.from + (segment.to - segment.from) * ease(segment.easing, u);
}

/** An upper bound on how fast the segment can still grow after `time`, in fill per millisecond. */
export function remainingRate(segment: ProgressSegment, time: number) {
  const u = segment.duration > 0 ? (time - segment.start) / segment.duration : 1;
  if (u >= 1 || segment.to <= segment.from) return 0;
  const t0 = solveT(segment.easing, Math.max(0, u));
  const [minX] = derivativeRange(segment.easing[0], segment.easing[2], t0);
  const [, maxY] = derivativeRange(segment.easing[1], segment.easing[3], t0);
  const slope = minX > 0 ? Math.max(0, maxY) / minX : Infinity;
  return (segment.to - segment.from) / segment.duration * slope;
}

/**
 * The segment that replaces `current` when the rail advances at timeline time `now`. It starts
 * where `current` is at `now` and is pinned to `now`, so however late the replacement reaches the
 * screen it has advanced at least as far as the fill it replaces: the browser keeps moving the old
 * fill (on the compositor) while the main thread is busy, and `now` lags behind what is on screen.
 * Its easing curve lies on or above the diagonal, and its duration is short enough that its chord
 * outruns the replaced fill's fastest remaining speed.
 */
export function advanceSegment(current: ProgressSegment | undefined, now: number, to: number, duration: number, easing: Easing): ProgressSegment {
  // The first fill may start drawing later than `now`, which only keeps it behind this model.
  if (!current) return { from: RAIL_START, to: Math.max(RAIL_START, to), start: now, duration, easing };
  const from = progressAt(current, now);
  const target = Math.max(from, to, current.to);
  const rate = remainingRate(current, now);
  const catchUp = rate > 0 ? (target - from) / rate : duration;
  return { from, to: target, start: now, duration: Math.max(0, Math.min(duration, catchUp)), easing };
}

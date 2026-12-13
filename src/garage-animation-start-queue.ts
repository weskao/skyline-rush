// Animated Garage artwork (3x GIFs) is heavy to decode on a slow phone. Cycling tabs or scrolling the Trial Shop
// used to swap every visible card to its GIF in the same frame, which the throttled phone profile showed as
// long tasks. Cards now ask this queue: a card starts animating only after it has stayed on screen for a short
// dwell time, and cards that appear together start one at a time.

type Timer = ReturnType<typeof setTimeout>;

export interface AnimationStartQueueOptions {
  dwellMs?: number;
  spacingMs?: number;
  setTimer?: (fn: () => void, ms: number) => Timer;
  clearTimer?: (handle: Timer) => void;
}

export interface AnimationStartQueue {
  /** Starts `start` once its turn comes; the returned function withdraws the request. */
  request(start: () => void): () => void;
}

export function createAnimationStartQueue({
  dwellMs = 320,
  spacingMs = 140,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = handle => clearTimeout(handle),
}: AnimationStartQueueOptions = {}): AnimationStartQueue {
  const ready: Array<() => void> = [];
  let spacing: Timer | undefined;

  const startNext = (): void => {
    spacing = undefined;
    const start = ready.shift();
    if (!start) return;
    start();
    spacing = setTimer(startNext, spacingMs);
  };

  return {
    request(start) {
      let dwell: Timer | undefined = setTimer(() => {
        dwell = undefined;
        ready.push(start);
        if (!spacing) startNext();
      }, dwellMs);
      return () => {
        if (dwell !== undefined) { clearTimer(dwell); dwell = undefined; return; }
        const index = ready.indexOf(start);
        if (index >= 0) ready.splice(index, 1);
        if (!ready.length && spacing !== undefined) { clearTimer(spacing); spacing = undefined; }
      };
    },
  };
}

export const garageAnimationStarts = createAnimationStartQueue();

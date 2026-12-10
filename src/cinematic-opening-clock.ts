// Slow shader compilation must not erase an entire venue. At normal cadence no time is altered.
const MAX_FRAME_MS = 380;

export function createOpeningClock() {
  let previous = 0, shown = 0;
  return {
    get latest() { return shown; },
    start(now: number) { previous = shown = now; },
    at(now: number): number {
      if (Number.isFinite(now) && now >= previous) {
        shown += Math.min(MAX_FRAME_MS, now - previous);
        previous = now;
      }
      return shown;
    },
  };
}

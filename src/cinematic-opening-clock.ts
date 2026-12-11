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

// The renderer can legitimately take longer than 18 wall-clock seconds, but a
// dead renderer must never own the lobby. Timers measure actual presentation progress.
const OPENING_STALL_MS = 8_000;
const OPENING_MAX_WALL_MS = 42_000;

export function createOpeningWatchdog(started: number) {
  let lastProgress = started, lastShot: string | null = null, lastFraction = 0;
  return {
    advance(now: number, shot: string | null, fraction: number) {
      if (!shot || (shot === lastShot && fraction <= lastFraction)) return;
      lastShot = shot;
      lastFraction = fraction;
      lastProgress = now;
    },
    remaining(now: number) {
      return Math.max(0, Math.min(started + OPENING_MAX_WALL_MS, lastProgress + OPENING_STALL_MS) - now);
    },
  };
}

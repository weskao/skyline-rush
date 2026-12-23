import { setTimeout as delay } from 'node:timers/promises';

// Polls an atlas drive until it finishes, and ends one that no longer can, so it never holds the shared WebGL queue:
// a page error, no new frame or no distance gained for `stallMs`, or `limitMs` in total returns `stopped`; a page that stops answering throws.
export async function watchDrive({ read, finished, errors, report, stallMs = 60_000, limitMs = 900_000, everyMs = 200 }) {
  const started = Date.now();
  let frames, moved = started, distance, advanced = started;
  while (true) {
    const answer = new AbortController();
    const snap = await Promise.race([read(), delay(stallMs, null, { signal: answer.signal }).catch(() => null)]);
    answer.abort();
    if (!snap) throw Error(`the page stopped answering for ${stallMs / 1000} s`);
    const now = Date.now();
    report?.(snap, now - started);
    if (finished(snap)) return { snap, stopped: null };
    if (snap.frames !== frames) { frames = snap.frames; moved = now; }
    if (snap.distance === undefined || snap.distance !== distance) { distance = snap.distance; advanced = now; }
    const stopped = errors.find(error => error.startsWith('pageerror'))
      ?? (now - moved >= stallMs ? `stalled: no new frame for ${stallMs / 1000} s after frame ${frames}` : null)
      ?? (now - advanced >= stallMs ? `the car was held at ${Math.round(distance)} m for ${stallMs / 1000} s` : null)
      ?? (now - started >= limitMs ? `did not finish within ${limitMs / 1000} s` : null);
    if (stopped) return { snap, stopped };
    await delay(everyMs);
  }
}

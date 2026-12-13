import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAnimationStartQueue } from '../src/garage-animation-start-queue.ts';

// A fake clock: timers run only when the test advances time, so the order is exact.
function fakeClock() {
  let now = 0; let id = 0; const timers = new Map();
  return {
    setTimer: (fn, ms) => { timers.set(++id, { at: now + ms, fn }); return id; },
    clearTimer: handle => { timers.delete(handle); },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        timers.delete(next[0]); now = next[1].at; next[1].fn();
      }
      now = end;
    },
    pending: () => timers.size,
  };
}

test('an animation starts only after its card has stayed on screen for the dwell time', () => {
  const clock = fakeClock(); const started = [];
  const queue = createAnimationStartQueue({ dwellMs: 300, spacingMs: 120, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  queue.request(() => started.push('a'));
  clock.advance(299);
  assert.deepEqual(started, []);
  clock.advance(1);
  assert.deepEqual(started, ['a']);
});

test('a card that scrolls or tabs away before the dwell time never starts its animation', () => {
  const clock = fakeClock(); const started = [];
  const queue = createAnimationStartQueue({ dwellMs: 300, spacingMs: 120, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  const cancel = queue.request(() => started.push('a'));
  clock.advance(200);
  cancel();
  clock.advance(1000);
  assert.deepEqual(started, []);
  assert.equal(clock.pending(), 0, 'no timer left behind');
});

test('cards that appear together start one at a time, spaced apart, in the order they appeared', () => {
  const clock = fakeClock(); const started = [];
  const queue = createAnimationStartQueue({ dwellMs: 300, spacingMs: 120, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  for (const id of ['a', 'b', 'c', 'd']) queue.request(() => started.push(id));
  clock.advance(300);
  assert.deepEqual(started, ['a']);
  clock.advance(120);
  assert.deepEqual(started, ['a', 'b']);
  clock.advance(240);
  assert.deepEqual(started, ['a', 'b', 'c', 'd']);
  clock.advance(1000);
  assert.equal(clock.pending(), 0);
});

test('cancelling a waiting card lets the next one take its turn without a gap', () => {
  const clock = fakeClock(); const started = [];
  const queue = createAnimationStartQueue({ dwellMs: 300, spacingMs: 120, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  queue.request(() => started.push('a'));
  const cancelB = queue.request(() => started.push('b'));
  queue.request(() => started.push('c'));
  clock.advance(300);
  cancelB();
  clock.advance(120);
  assert.deepEqual(started, ['a', 'c']);
  cancelB();
  assert.deepEqual(started, ['a', 'c'], 'cancelling twice is harmless');
});

test('a card that comes back after the queue went idle starts after the dwell time only', () => {
  const clock = fakeClock(); const started = [];
  const queue = createAnimationStartQueue({ dwellMs: 300, spacingMs: 120, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  queue.request(() => started.push('a'));
  clock.advance(2000);
  queue.request(() => started.push('b'));
  clock.advance(300);
  assert.deepEqual(started, ['a', 'b']);
});

test('Garage artwork swaps in its animated GIF through the shared start queue, not as soon as it intersects', () => {
  const image = readFileSync(new URL('../src/GarageArtworkImage.vue', import.meta.url), 'utf8');
  assert.match(image, /import \{ garageAnimationStarts \} from '\.\/garage-animation-start-queue\.ts';/);
  assert.match(image, /garageAnimationStarts\.request\(/);
  assert.match(image, /animationReady\.value && !reducedMotion\.value/);
  assert.doesNotMatch(image, /props\.animatedSrc && visible\.value/, 'visibility alone no longer starts a GIF');
});

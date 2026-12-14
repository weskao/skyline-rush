import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STARTUP_PROGRESS, RAIL_START, advanceSegment, ease, easingCss, progressAt } from '../src/startup-progress.ts';

// The browser draws a new fill on its first frame after the handoff. While the main thread is busy
// (main.js evaluating, the lobby building) the old fill keeps moving on the compositor, so that
// frame can come seconds after `now`. An unpinned animation would start drawing from there.
const drawn = (segment, firstFrame) => ({ ...segment, start: segment.start ?? firstFrame });
const LAGS = [0, 16, 120, 600, 2000, 6000];
const HANDOFFS = Array.from({ length: 49 }, (_, i) => i * 250);

function handOff(current, now, stage, motion = true) {
  const { ceiling, duration, milestone, easing } = STARTUP_PROGRESS[stage];
  return advanceSegment(current, now, motion ? ceiling : milestone, motion ? duration : 0, easing);
}

function assertNeverBehind(previous, now, next) {
  for (const lag of LAGS) {
    const firstFrame = now + lag;
    const before = progressAt(previous, firstFrame);
    const after = progressAt(drawn(next, firstFrame), firstFrame);
    assert.ok(after >= before - 1e-9,
      `handoff at ${now} ms drawn ${lag} ms later goes back from ${before.toFixed(4)} to ${after.toFixed(4)}`);
  }
}

test('a stage handoff never draws the rail behind the fill it replaces, however late its first frame', () => {
  const first = handOff(undefined, 0, 0);
  for (const stageOneAt of HANDOFFS) {
    const stageOne = handOff(first, stageOneAt, 1);
    assertNeverBehind(first, stageOneAt, stageOne);
    for (const delay of [0, 300, 1500, 4000]) {
      const stageTwo = handOff(stageOne, stageOneAt + delay, 2);
      assertNeverBehind(stageOne, stageOneAt + delay, stageTwo);
      for (const readyDelay of [0, 120, 900, 3000]) {
        const readyAt = stageOneAt + delay + readyDelay;
        assertNeverBehind(stageTwo, readyAt, handOff(stageTwo, readyAt, 3));
      }
    }
  }
});

test('a handoff continues from where the rail is, pinned to that moment, and ends no lower than before', () => {
  const first = handOff(undefined, 1000, 0);
  assert.equal(first.from, RAIL_START);
  const next = handOff(first, 5000, 1);
  assert.equal(next.start, 5000);
  assert.equal(next.from, progressAt(first, 5000));
  assert.ok(next.to >= first.to);
  assert.ok(next.duration > 0 && next.duration <= STARTUP_PROGRESS[1].duration);
  const ready = handOff(next, 6000, 3);
  assert.equal(progressAt(ready, 6000 + ready.duration), 1);
});

test('switching to reduced motion mid-load jumps forward, never below a ceiling already drawn', () => {
  const first = handOff(undefined, 0, 0);
  for (const now of HANDOFFS) {
    const still = handOff(first, now, 1, false);
    assert.equal(still.duration, 0);
    assert.ok(still.to >= first.to, `reduced-motion stage 1 at ${now} ms drops to ${still.to}`);
    assertNeverBehind(first, now, still);
    const resumed = handOff(still, now + 500, 2);
    assertNeverBehind(still, now + 500, resumed);
  }
});

test('every rail easing stays on or above its diagonal, which the handoff bound relies on', () => {
  for (const { easing } of STARTUP_PROGRESS) {
    const [x1, y1, x2, y2] = easing;
    assert.ok(y1 >= x1 && y2 >= x2, `${easingCss(easing)} dips below its diagonal`);
    for (let u = 0; u <= 1; u += 1 / 64) assert.ok(ease(easing, u) >= u - 1e-9);
  }
  assert.equal(easingCss(STARTUP_PROGRESS[3].easing), 'cubic-bezier(0,0,0.58,1)');
});

test('stage ceilings rise and only the ready stage completes the rail', () => {
  STARTUP_PROGRESS.forEach((stage, index) => {
    assert.ok(stage.milestone <= stage.ceiling);
    if (index) assert.ok(stage.ceiling > STARTUP_PROGRESS[index - 1].ceiling);
  });
  assert.ok(STARTUP_PROGRESS.slice(0, 3).every(stage => stage.ceiling < 1));
  assert.equal(STARTUP_PROGRESS[3].ceiling, 1);
});

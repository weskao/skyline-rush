import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceCountdown } from '../src/frame-pacing.ts';

const grid = () => ({ mode: 'classic', phase: 'countdown', countdown: 3, player: { speed: 0 }, rivals: [] });
test('the grid stays at three until the separate prelude ends, then runs the complete countdown', async () => {
  const { createRacePrelude } = await import('../src/race-prelude.ts');
  const prelude = createRacePrelude(), race = grid();
  // The warm-up frame is drawn as the film's first frame, so the loader never reveals the driver's rig first.
  assert.equal(prelude.frame(race, .12, true, true), 0);
  assert.equal(prelude.hold, false, 'the film itself does not hold before it is on screen');
  assert.equal(prelude.frame(race, 9, true, true), 0, 'a long load does not run the film clock');
  assert.equal(prelude.frame(race, .2, true, false), 0);
  let camera;
  for (let i = 0; i < 20; i++) camera = prelude.frame(race, .1, true, false);
  assert.ok(camera > 0);
  assert.equal(race.countdown, 3);
  assert.equal(prelude.frame(race, 7, true, false), null);
  assert.equal(prelude.hold, true, 'do not spend the frame that released the prelude');
  assert.equal(prelude.frame(race, .1, true, false), null);
  assert.equal(prelude.hold, false);
  for (const remaining of [2, 1, 0]) {
    advanceCountdown(race, 1);
    assert.equal(race.countdown, remaining);
  }
  assert.equal(race.phase, 'racing');
});

test('Skip releases once, without replay on Resume; the next race can play its own prelude', async () => {
  const { createRacePrelude } = await import('../src/race-prelude.ts');
  const prelude = createRacePrelude(), race = grid();
  prelude.frame(race, .02, true, false);
  prelude.skip();
  assert.equal(prelude.frame(race, .02, true, false), null);
  assert.equal(race.countdown, 3);
  race.phase = 'paused';
  prelude.frame(race, .02, true, false);
  race.phase = 'countdown';
  assert.equal(prelude.frame(race, .02, true, false), null);
  assert.equal(prelude.frame(grid(), .02, true, false), 0);
});

test('the opt-out, comfort mode and non-countdown modes cannot hold a race', async () => {
  const { createRacePrelude } = await import('../src/race-prelude.ts');
  const prelude = createRacePrelude();
  assert.equal(prelude.frame(grid(), .02, false, false), null);
  assert.equal(prelude.hold, false);
  assert.equal(prelude.frame({ ...grid(), mode: 'free' }, .02, true, false), null);
  assert.equal(prelude.hold, false);
});

test('a stalled presentation frame cannot swallow more than one countdown digit', async () => {
  const { countdownFrameSeconds } = await import('../src/frame-pacing.ts');
  const race = grid(), shown = new Set([3]);
  for (let i = 0; i < 16 && race.phase === 'countdown'; i++) {
    advanceCountdown(race, countdownFrameSeconds(i % 2 ? 1.5 : .8));
    if (race.phase === 'countdown') shown.add(Math.ceil(race.countdown));
  }
  assert.deepEqual([...shown], [3, 2, 1]);
  assert.equal(countdownFrameSeconds(1 / 60), 1 / 60, 'ordinary frame timing is unchanged');
  assert.equal(countdownFrameSeconds(NaN), 0);
});

test('the warm-up frame holds the countdown even if its draw clears scenery readiness', async () => {
  const { createPresentation } = await import('../src/presentation.ts');
  const race = grid(), skipStates = [];
  const presentation = createPresentation(undefined, { racePrelude: () => true, showPreludeSkip: visible => skipStates.push(visible) });
  assert.equal(presentation.beforeCountdown(race, .1, false, true), true, 'the warm-up frame cannot emit a tick');
  assert.equal(presentation.beforeCountdown(race, .1, false, false), true, 'the next frame owns the film');
  presentation.skipPrelude();
  assert.equal(presentation.beforeCountdown(race, .1, false, false), true, 'settle the skip before handing off');
  assert.equal(presentation.beforeCountdown(race, .1, false, false), false, 'the first playable countdown frame can tick');
  assert.deepEqual(skipStates, [false, true, false, false]);
  assert.equal(race.countdown, 3);
});

test('a drawn grid under the track loader cannot release the film or the countdown', async () => {
  const { createPresentation } = await import('../src/presentation.ts');
  for (const racePrelude of [true, false]) {
    const race = grid(), skipStates = [];
    const presentation = createPresentation(undefined, { racePrelude: () => racePrelude, showPreludeSkip: visible => skipStates.push(visible) });
    assert.equal(presentation.beforeCountdown(race, .1, false, true, true), true);
    presentation.afterDraw();
    assert.equal(presentation.beforeCountdown(race, 1, false, false, true), true, 'a ready grid must wait for the loader exit');
    assert.ok(skipStates.every(visible => !visible), 'a covered grid must not expose the film controls');
    assert.equal(presentation.beforeCountdown(race, .1, false, false, false), racePrelude);
    assert.equal(presentation.update(race, 0).preRaceCameraMs, racePrelude ? 0 : null);
    assert.equal(race.countdown, 3);
  }
});

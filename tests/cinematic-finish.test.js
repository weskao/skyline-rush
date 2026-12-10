import assert from 'node:assert/strict';
import test from 'node:test';
import { createPresentation } from '../src/presentation.ts';

function completedRace() {
  return Object.freeze({ phase: 'finished', elapsed: 58.62, mode: 'classic',
    player: Object.freeze({ speed: 71, distance: 5000 }),
    result: Object.freeze({ time: 58.62, position: 3, score: 520 }) });
}
test('finish and post-race cameras are allowed 3.5s without altering the saved result', () => {
  const race = completedRace(), before = structuredClone(race);
  const presentation = createPresentation(undefined, { finishCamera: () => true });
  const first = { ...presentation.update(race, 0, false, 0) };
  assert.equal(first.finishCameraMs, 0);
  assert.equal(first.results, false);
  assert.equal(presentation.update(race, .04, false, 1.5).finishCameraMs, 1500);
  assert.equal(presentation.update(race, .04, false, 1.999).results, false);
  const result = { ...presentation.update(race, .02, false, .002) };
  assert.equal(result.finishCameraMs, null);
  assert.equal(result.results, true);
  assert.deepEqual(race, before);
});
test('skip, comfort, and changing race release the post-race camera immediately', () => {
  const presentation = createPresentation(undefined, { finishCamera: () => true });
  const race = completedRace();
  presentation.update(race, .02, false, .4);
  presentation.skipFinish();
  assert.equal(presentation.update(race, 0).results, true);
  assert.equal(presentation.update(race, 0).finishCameraMs, null);
  const next = completedRace();
  assert.equal(presentation.update(next, 0).results, false);
  assert.equal(presentation.update(next, 0, true).results, true);
  assert.equal(presentation.update(next, 0, false).finishCameraMs, null);
  assert.equal(presentation.update({ phase: 'racing', player: { speed: 0 } }, 0).results, false);
});


test('the final racing frame cannot consume the new finish camera or its skip control', () => {
  const presentation = createPresentation(undefined, { finishCamera: () => true });
  presentation.update({ phase: 'racing', player: { speed: 0 } }, 0);
  const staleFrame = presentation.update(completedRace(), .05, false, 5.1);
  assert.equal(staleFrame.finishCameraMs, 0);
  assert.equal(staleFrame.results, false);
});

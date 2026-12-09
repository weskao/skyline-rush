import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trackGlideDuration, trackGlideProgress } from '../src/track-gallery-focus.ts';

test('track glide starts and lands gently, without overshoot or an unbounded duration', () => {
  assert.equal(trackGlideProgress(-1), 0);
  assert.equal(trackGlideProgress(1.5), 1);
  assert.ok(trackGlideProgress(.1) < .1);
  assert.ok(trackGlideProgress(.9) > .9);
  assert.equal(trackGlideProgress(.5), .5);
  assert.ok(trackGlideDuration(50) < trackGlideDuration(600));
  assert.equal(trackGlideDuration(-600), trackGlideDuration(600));
  assert.equal(trackGlideDuration(10_000), 430);
});

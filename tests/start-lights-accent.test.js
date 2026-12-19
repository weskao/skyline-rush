import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStartLightsAccent } from '../src/start-lights-accent.ts';

test('one localized beam animation per visible real countdown beat, without animating the readout', () => {
  const animations = [], selectedDurations = [];
  const update = createStartLightsAccent({ animate(frames) {
    const record = { frames, cancelled: false, cancel() { this.cancelled = true; } };
    animations.push(record);
    return record;
  } }, name => {
    selectedDurations.push(name);
    return { duration: 250, easing: 'linear' };
  });
  const race = {};
  update(race, 'loading', false, false);
  assert.equal(animations.length, 0);
  update(race, '3', true, false);
  for (let i = 0; i < 120; i++) update(race, '3', true, false);
  assert.equal(animations.length, 1);
  update(race, 'GO', false, false); // paused before the second light
  assert.equal(animations[0].cancelled, true);
  update(race, '3', true, false); // resume the same beat
  assert.equal(animations.length, 1);
  update(race, '2', true, true); // reduced motion
  update(race, '2', true, false);
  assert.equal(animations.length, 1);
  update(race, '1', true, false);
  update(race, 'GO', true, false);
  assert.equal(animations.length, 3);
  assert.match(animations[1].frames[0].transform, /scaleX\(1\)/);
  assert.match(animations[2].frames[0].transform, /scaleX\(\.2\)/);
  assert.equal(animations[2].frames.at(-1).opacity, 0);
  assert.equal(animations[1].cancelled, true);
  assert.deepEqual(selectedDurations, ['fast', 'fast', 'base']);
  assert.ok(animations.every(item => item.frames.every(frame => Object.hasOwn(frame, 'transform') &&
    Object.hasOwn(frame, 'opacity') && !Object.hasOwn(frame, 'filter'))));
  update({}, '3', true, false);
  assert.equal(animations.length, 4);
  assert.equal(animations[2].cancelled, true);
});

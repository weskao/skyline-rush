import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStartLightsAccent } from '../src/start-lights-accent.ts';

test('one synchronized hit and sweep per visible beat, cancelled together on pause, comfort or restart', () => {
  const strikes = [], sweeps = [];
  const target = list => ({ animate(frames, options) {
    const record = { frames, options, cancelled: false, cancel() { this.cancelled = true; } };
    list.push(record);
    return record;
  } });
  const update = createStartLightsAccent(target(sweeps), target(strikes),
    name => ({ duration: { base: 240, slow: 480 }[name], easing: 'linear' }));
  const race = {};
  update(race, 'loading', false, false);
  assert.equal(sweeps.length + strikes.length, 0);
  for (let i = 0; i < 120; i++) update(race, '3', true, false);
  update(race, 'GO', false, false);
  update(race, '3', true, false);
  update(race, '2', true, true);
  update(race, '2', true, false);
  assert.equal(sweeps.length, 1);
  assert.equal(strikes.length, 1);
  assert.ok(strikes[0].cancelled && sweeps[0].cancelled);
  update(race, '1', true, false);
  update(race, 'GO', true, false);
  assert.ok(strikes[1].cancelled && sweeps[1].cancelled);
  assert.ok(sweeps[1].options.duration >= 480);
  assert.match(sweeps[1].frames[0].transform, /scaleX\(1\./);
  assert.match(sweeps[2].frames.at(-1).transform, /scaleX\(1\./);
  assert.ok(sweeps.every(sweep => sweep.frames.at(-1).opacity === 0));
  assert.ok(strikes.every(strike => strike.frames.at(-1).scale === '1' && !('transform' in strike.frames[0]) &&
    strike.frames.every(frame => frame.opacity >= .7)));
  update(race, 'GO', true, true);
  assert.ok(strikes[2].cancelled && sweeps[2].cancelled);
  update({}, 'GO', true, false);
  update({}, '3', true, false);
  assert.ok(strikes[3].cancelled && sweeps[3].cancelled);
  assert.equal(strikes.length, 5);
  assert.equal(sweeps.length, 5);
  assert.ok([...strikes, ...sweeps].every(item => item.frames.every(frame =>
    Object.keys(frame).every(key => ['transform', 'translate', 'scale', 'opacity', 'offset', 'easing'].includes(key)))));
});

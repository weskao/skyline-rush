import test from 'node:test';
import assert from 'node:assert/strict';
import { makeAuroraIce, updateAuroraIce } from '../src/aurora-lakeshore-ice.ts';

test('S-bend snow bands use a stable world origin and fade out before the gallery', () => {
  const u = makeAuroraIce();
  const update = (station, origin = {x:120,z:-2600}, quality = 'high', endless = false, track = 'aurora') => {
    updateAuroraIce(u, track, origin, station, endless, quality);
    return u.auroraApronSnow?.value ?? 0;
  };
  assert.equal(update(2200), 0, 'lake and its exit are unchanged');
  assert.ok(update(2340) > .2 && update(2340) < .9, 'ease into the open hillside');
  assert.equal(update(2800), 1);
  assert.deepEqual(u.auroraIceOrigin.value.toArray(), [120,-2600]);
  assert.equal(update(2805, {x:122,z:-2605}), 1);
  assert.deepEqual(u.auroraIceOrigin.value.toArray(), [122,-2605]);
  assert.ok(update(4030) > .2 && update(4030) < .9);
  assert.equal(update(4300), 0);
  assert.equal(update(2800, undefined, 'low'), 0);
  assert.equal(update(2800, undefined, 'high', true), 0);
  assert.equal(update(2800, undefined, 'medium', false, 'canyon'), 0);
  assert.equal(update(2800, null), 0);
});

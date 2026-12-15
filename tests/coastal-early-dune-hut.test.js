import assert from 'node:assert/strict';
import test from 'node:test';
import { detailPlan, landmarkSafePlan, roadObstacles } from '../src/world-tour-scene.js';
import { useCoastalVerge } from '../src/world-tour-landmark-frontage.js';
import { solidParts } from '../src/world-tour-solid-parts.js';

const firstDuneHut = item => item.kind === 'beach-hut' && item.side === -1 && item.slot === 3
  && item.offset === 32 && item.distance >= 7178 && item.distance < 7178.1;

test('replace only the foreground dune hut on Coastal Horizon with existing grounded scrub', () => {
  const original = landmarkSafePlan('coastal', 59).find(firstDuneHut);
  assert.ok(original);
  assert.deepEqual(solidParts('coastal', original), []);
  assert.deepEqual(useCoastalVerge([original], () => true), [original]);
  const expected = { ...original, kind: 'coastal-scrub' };
  assert.deepEqual(useCoastalVerge([original], () => false), [expected]);
  const atSameSlot = list => list.find(x => x.slot === original.slot && x.side === original.side);
  assert.deepEqual(atSameSlot(detailPlan('coastal', 59, 'high', false, true)), expected);
  assert.deepEqual(atSameSlot(detailPlan('coastal', 59, 'high', false, false)), original);
  for (const tier of ['low', 'medium']) assert.equal(atSameSlot(detailPlan('coastal', 59, tier, false, true)), undefined);
  for (const [chunk, distance] of [[60, 7296], [61, 7367]]) {
    assert.ok(detailPlan('coastal', chunk, 'high', false, true)
      .some(x => x.kind === 'beach-hut' && x.side === -1 && Math.round(x.distance) === distance));
  }
  assert.ok(!roadObstacles('coastal').some(x => x.kind === 'beach-hut' && x.from < 7178.1 && x.to > 7178));
});

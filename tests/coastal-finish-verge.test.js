import assert from 'node:assert/strict';
import test from 'node:test';
import { filterTourDetailPlan } from '../src/world-tour-detail-plan.js';
import { sceneryPlan } from '../src/world-tour-scenery.js';
import { solidParts } from '../src/world-tour-solid-parts.js';

const identity = ({ distance, side, kind }) => [Math.round(distance), side, kind];
const targets = [[83, 10027, 'sea-wall'], [84, 10104, 'beach-hut']];

test('the finite Coastal Horizon finish keeps non-colliding inland props off the dune view', () => {
  for (const [chunk, metres, kind] of targets) {
    const raw = sceneryPlan('coastal', chunk, false, true);
    const item = raw.find(p => Math.round(p.distance) === metres && p.kind === kind && p.side === -1);
    assert.ok(item);
    assert.deepEqual(solidParts('coastal', item), []);
    for (const tier of ['medium', 'high']) {
      const stock = filterTourDetailPlan('coastal', raw, tier, false, solidParts);
      const finite = filterTourDetailPlan('coastal', raw, tier, true, solidParts);
      assert.ok(stock.includes(item));
      assert.ok(!finite.includes(item), `${tier}: ${kind} at ${metres} must not cover the dunes`);
    }
    assert.deepEqual(
      filterTourDetailPlan('coastal', raw, 'low', true, solidParts),
      filterTourDetailPlan('coastal', raw, 'low', false, solidParts),
    );
  }
});

test('the finish cleanup preserves seaward scenery and inland props outside the buffer', () => {
  const prop = (distance, side, kind) => ({ distance, side, kind, size: 1, offset: 39, slot: 0 });
  const raw = [
    prop(10019, -1, 'beach-hut'), prop(10020, -1, 'beach-hut'),
    prop(10070, 1, 'sea-wall'), prop(10119, -1, 'sea-wall'),
    prop(10119, -1, 'sign-stack'), prop(10120, -1, 'sea-wall'),
  ];
  assert.deepEqual(
    filterTourDetailPlan('coastal', raw, 'high', true, solidParts).map(identity),
    [raw[0], raw[2], raw[4], raw[5]].map(identity),
  );
});

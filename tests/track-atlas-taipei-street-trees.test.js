import assert from 'node:assert/strict';
import test from 'node:test';
import { detailPlan, landmarkSafePlan } from '../src/world-tour-scene.js';
import { isSolidProp, propParts, PROP_REACH } from '../src/world-tour-scenery.js';

const chunks = Array.from({ length: 84 }, (_, c) => c);
const plan = quality => chunks.flatMap(c => detailPlan('taipei', c, quality, true, true));
const count = (items, from, to) => items.filter(p => p.kind === 'banyan' && p.distance >= from && p.distance < to).length;

test('the finite Taipei streets are tree-lined like the art, in the slots that were signals and shelters', () => {
  const high = plan('high'), original = chunks.flatMap(c => landmarkSafePlan('taipei', c, false, true));
  // City streets outside the authored views and the two sunken roads.
  for (const [from, to] of [[0, 850], [2450, 2780], [3730, 4900], [5660, 6900], [7280, 10000]]) {
    const metres = 1000 * count(high, from, to) / (to - from);
    assert.ok(metres >= 16, `${from}-${to} m has ${metres.toFixed(1)} trees per km`);
  }
  assert.ok(high.some(p => p.kind === 'traffic-light') && high.some(p => p.kind === 'bus-stop'));
  assert.ok(high.length <= original.length, 'no prop is added');
  const authored = p => (p.side === -1 && p.distance > 850 && p.distance < 1740) || (p.side === 1 && p.distance > 1890 && p.distance < 2215);
  const same = items => items.filter(p => p.kind === 'banyan' && authored(p)).map(p => p.distance);
  assert.deepEqual(same(high), same(original), 'the Office lawn and gate plaza keep their trees');
});

test('a street tree is out of the car\'s reach, clear of its neighbours, and leaves Low and endless as they were', () => {
  const high = plan('high'), old = new Set(chunks.flatMap(c => landmarkSafePlan('taipei', c, false, true))
    .filter(p => p.kind === 'banyan').map(p => `${p.side} ${p.distance}`));
  const added = high.filter(p => p.kind === 'banyan' && !old.has(`${p.side} ${p.distance}`));
  assert.ok(added.length > 60, `${added.length} trees`);
  const span = ({ kind, side, distance, offset, size }) => {
    const parts = propParts(kind), x = parts.flatMap(b => [side * b.min.x, side * b.max.x]);
    return [distance - Math.max(...parts.map(b => b.max.z)) * size, distance - Math.min(...parts.map(b => b.min.z)) * size,
      offset + Math.min(...x) * size, offset + Math.max(...x) * size];
  };
  for (const tree of added) {
    assert.ok(!isSolidProp(tree)); const [a, b, near, far] = span(tree);
    assert.ok(near >= PROP_REACH, `${tree.distance} reaches ${near}`);
    for (const other of high) {
      if (other === tree || other.side !== tree.side) continue;
      const [c, d, n, f] = span(other);
      assert.ok(!(a < d && c < b && near < f && n < far), `tree at ${tree.distance.toFixed(0)} grows through the ${other.kind} at ${other.distance.toFixed(0)}`);
    }
  }
  for (const p of plan('low')) assert.ok(p.kind !== 'banyan' || old.has(`${p.side} ${p.distance}`), 'Low keeps its own plan');
  const kinds = items => items.map(p => `${p.kind} ${p.distance}`);
  assert.deepEqual(kinds(detailPlan('taipei', 3, 'high', true, false)), kinds(landmarkSafePlan('taipei', 3, false, true)));
});

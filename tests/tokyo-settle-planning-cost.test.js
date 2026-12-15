import assert from 'node:assert/strict';
import test from 'node:test';
import { sceneryPlan } from '../src/world-tour-scenery.js';

test('settling does not materialize before/after neighbourhood arrays', () => {
  let copies = 0;
  const filter = Array.prototype.filter;
  Array.prototype.filter = function (...args) {
    // Match the settle work records, without counting unrelated route planning filters.
    const first = this[0];
    if (first && Object.hasOwn(first, 'raw') && Object.hasOwn(first, 'slabs') && Object.hasOwn(first, 'solid')) copies++;
    return Reflect.apply(filter, this, args);
  };
  try { assert.ok(sceneryPlan('tokyo', 31, false, false).length > 0); }
  finally { Array.prototype.filter = filter; }
  assert.equal(copies, 0);
});

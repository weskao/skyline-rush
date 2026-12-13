// The reveal's Garage actions (Drive this car / Apply paint) live in their own acquisition module, and equip only
// through the Garage paths they are handed, only when the player presses the action.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { acquisitionGarageActions } from '../src/acquisition-garage-actions.ts';
import { equippedCar } from '../src/car-catalog.ts';

test('a car drives and a paint applies through the Garage paths, and nothing is equipped until applied', () => {
  const calls = [];
  let paint = 'pearl';
  const resolve = acquisitionGarageActions({
    equipCar: id => { calls.push(['car', id]); return true; },
    equipPaint: id => { calls.push(['paint', id]); paint = id; return true; },
    equippedPaint: () => paint,
  });
  const car = resolve({ id: 'crimson-gt', kind: 'car' }), coat = resolve({ id: 'aurora', kind: 'paint' });
  assert.equal(car.kind, 'drive');
  assert.equal(coat.kind, 'paint');
  assert.deepEqual(calls, [], 'resolving an action equips nothing');
  assert.equal(coat.isApplied(), false);
  assert.equal(coat.apply(), true);
  assert.equal(coat.isApplied(), true);
  assert.equal(car.apply(), true);
  assert.equal(car.isApplied(), equippedCar() === 'crimson-gt');
  assert.deepEqual(calls, [['paint', 'aurora'], ['car', 'crimson-gt']]);
  for (const item of [{ id: 'nope', kind: 'paint' }, { id: 'nope', kind: 'car' }, { id: 'thruster-ion', kind: 'equipment' }])
    assert.equal(resolve(item), undefined);
});

test('garage-ui wires the resolver instead of holding it', () => {
  const ui = readFileSync(new URL('../src/garage-ui.ts', import.meta.url), 'utf8');
  assert.match(ui, /acquisitionGarageActions\(/);
  assert.doesNotMatch(ui, /kind: 'paint', apply/);
});

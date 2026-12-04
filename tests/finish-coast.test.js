import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPresentation } from '../src/presentation.ts';
import { vehicleContactSize } from '../src/vehicle-contact-size.js';

function finish(trackId = 'coast', distance = 2000) {
  return { phase: 'finished', trackId, player: { distance, speed: 80, x: 0, altitude: 0 }, rivals: [], traffic: [], result: { time: 30, position: 2, collisions: 1 } };
}

for (const kind of ['rivals', 'traffic']) {
  test(`finish coast cannot pass through ${kind} ahead`, () => {
    const race = finish();
    const other = { name: kind === 'rivals' ? 'NOVA' : undefined, distance: 2006, x: 0, altitude: 0, speed: 0, ...(kind === 'rivals' ? { finishTime: 29 } : {}) };
    race[kind].push(other);
    const before = structuredClone(race);
    const presentation = createPresentation();
    const clearance = other.distance - race.player.distance - vehicleContactSize(race, race.player).front - vehicleContactSize(race, other).rear;
    for (let frame = 0; frame < 40; frame++) {
      const state = presentation.update(race, 1 / 60);
      assert.ok(state.finishDistance <= clearance, 'finish animation must not penetrate the vehicle hull');
    }
    assert.equal(presentation.update(race, 0).results, true);
    assert.deepEqual(race, before);
  });
}

test('finish coast respects physical clearance across the circuit lap seam', () => {
  const race = finish('harbor-circuit', 6000);
  race.rivals.push({ name: 'NOVA', distance: 4006, x: 0, altitude: 0, speed: 0, finishTime: 29 });
  assert.ok(createPresentation().update(race, 0.6).finishDistance < 0.5);
});

test('finish coast retains its full travel in an adjacent lane, above or behind another car', () => {
  const race = finish();
  race.rivals.push({ name: 'NOVA', distance: 2006, x: 4, altitude: 0 }, { name: 'ORBIT', distance: 2006, x: 0, altitude: 5 }, { name: 'APEX', distance: 1994, x: 0, altitude: 0 });
  assert.equal(createPresentation().update(race, 0.6).finishDistance, 80 * 0.12 * 0.6);
});

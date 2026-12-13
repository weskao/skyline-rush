import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIRCUIT_LENGTH } from '../src/circuit-track.ts';
import { createPresentation } from '../src/presentation.ts';

const finish = (trackId = 'coast') => ({
  phase: 'finished', trackId, elapsed: 30,
  player: { distance: 2000, speed: 80, x: 0, altitude: 0 },
  rivals: [], traffic: [], props: [], hazards: [],
  result: { time: 30, position: 2, collisions: 1 },
});

const traffic = { distance: 2006, x: 0, altitude: 0, body: { front: 3, rear: 3, halfWidth: 1.3 } };
const prop = { from: 2004, to: 2004.1, left: 1.1, right: 2, bottom: 0, top: 2 };
const hazard = { distance: 2005, x: 0, altitude: 0, height: 2.5, halfLength: 0.65 };

for (const [kind, obstacle, clearance] of [
  ['traffic', traffic, 0.21],
  ['rivals', { distance: 2006, x: 0, altitude: 0, name: 'NOVA', finishTime: 29 }, 0.47],
  ['props', prop, 1.21],
  ['hazards', hazard, 1.56],
]) {
  test(`finish coast stops before ${kind} at 30/60/120 Hz without changing the race result`, () => {
    const race = finish();
    race[kind].push(obstacle);
    const snapshot = structuredClone(race);
    for (const rate of [30, 60, 120]) {
      const presentation = createPresentation();
      let travel = 0;
      for (let frame = 0; frame < rate; frame++) {
        const state = presentation.update(race, 1 / rate);
        assert.ok(state.finishDistance >= travel, 'the car must not move backwards');
        assert.ok(state.finishDistance <= clearance + 1e-9, `coasted ${state.finishDistance} m into ${kind}`);
        travel = state.finishDistance;
      }
      assert.ok(travel > 0, 'use the clear portion of the run-out');
      assert.equal(presentation.update(race, 0).results, true);
    }
    assert.deepEqual(race, snapshot);
  });
}

test('a traffic car across the circuit seam still stops the finish coast', () => {
  const race = finish('harbor-circuit');
  race.player.distance = 3 * CIRCUIT_LENGTH;
  race.traffic.push({ ...traffic, distance: CIRCUIT_LENGTH + 6 });
  assert.ok(createPresentation().update(race, 0.6).finishDistance <= 0.21);
});

test('a finished rival across the circuit seam still limits the finish coast', () => {
  const race = finish('harbor-circuit');
  race.player.distance = 3 * CIRCUIT_LENGTH;
  race.rivals.push({ name: 'NOVA', distance: CIRCUIT_LENGTH + 6, x: 0, altitude: 0, speed: 0, finishTime: 29 });
  const snapshot = structuredClone(race);
  const state = createPresentation().update(race, 0.6);
  assert.ok(state.finishDistance > 0 && state.finishDistance <= 0.47);
  assert.deepEqual(race, snapshot);
});

test('a clear lane, a passing car on the other Tokyo branch, and a higher deck leave the coast free', () => {
  const race = finish('tokyo');
  race.traffic.push({ ...traffic, x: 4 }, { ...traffic, tokyoShortcut: 'A' }, { ...traffic, altitude: 5 });
  race.props.push({ ...prop, bottom: 4, top: 6 });
  race.hazards.push({ ...hazard, x: 5 });
  assert.equal(createPresentation().update(race, 0.6).finishDistance, 5.76);
});

test('an impact recovery keeps its collision-resolved pose at finish', () => {
  const race = finish();
  race.player.recovery = {};
  assert.equal(createPresentation().update(race, 0.6).finishDistance, 0);
});

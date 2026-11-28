import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace, RACE_TRACKS } from '../src/game.js';
import { createInteractiveTutorial } from '../src/interactive-tutorial.ts';

// Owner, 2026-11-29 (seventh report): released in a bend the nose keeps its direction and the car runs wide; a held
// lock turns the nose with the road.
function drive(race, distance, speed, input = {}, { altitude = 0, hz = 60, seconds = 1 } = {}) {
  Object.assign(race, { phase: 'racing', traffic: [], rivals: [], rings: [], pickups: [] });
  Object.assign(race.player, { distance, speed, altitude, x: 0, steering: 0, cooldown: 2 });
  for (let i = 0; i < hz * seconds; i++) stepRace(race, { throttle: true, ...input }, 1 / hz);
  return race.player;
}

test('Neon corners run a released car wide, in either direction, and steering keeps its authority', () => {
  const race = () => createRace('neon', { mode: 'time' });
  // 10 km lap (2026-11-15): underpass right corner 663-942 and night-market left bend 1685-1932.
  assert.ok(drive(race(), 1700, 88, {}, { seconds: .5 }).x > 2, 'the night-market left bend runs a released car right');
  assert.ok(drive(race(), 680, 88, {}, { seconds: .5 }).x < -2, 'the underpass right corner runs a released car left');
  for (const [distance, steer] of [[1700, -1], [680, 1]]) {
    const car = drive(race(), distance, 88, { steer }, { seconds: .25 });
    assert.equal(car.heading, 0, `${distance} m: full lock holds the nose on the road's line`);
    assert.ok(car.x * steer > .5, `${distance} m: full steering still moves the car toward the inside: ${car.x}`);
  }
});

test('the grid, the tutorial and a stopped car are never moved by a corner', () => {
  assert.equal(drive(createRace('neon', { mode: 'time' }), 40, 88, {}, { seconds: 1 / 60 }).x, 0);
  assert.equal(drive(createInteractiveTutorial().race, 330, 88, {}, { seconds: 1 / 60 }).x, 0);
  const stopped = createRace('neon', { mode: 'time' });
  Object.assign(stopped, { phase: 'racing', traffic: [], rivals: [] });
  Object.assign(stopped.player, { distance: 680, speed: 0, x: 1, steering: 0 });
  for (let i = 0; i < 60; i++) stepRace(stopped, { brake: true }, 1 / 60);
  assert.equal(stopped.player.x, 1);
});

test('a flying car runs wide through a corner exactly as a grounded car does', () => {
  const race = () => createRace('neon', { mode: 'time' });
  for (const distance of [1700, 1800]) {
    const air = drive(race(), distance, 88, {}, { altitude: 8, seconds: .5 }), x = air.x;
    assert.ok(air.altitude > 0, 'still airborne');
    assert.equal(x, drive(race(), distance, 88, {}, { seconds: .5 }).x, `${distance} m`);
  }
});

test('both streaming modes run a released car wide beyond the original finish exactly as on the first lap', () => {
  const first = drive(createRace('neon', { mode: 'time' }), 680, 88, {}, { seconds: .5 }).x;
  for (const mode of ['endless', 'elimination']) {
    // Neon is a closed lap (layout 7): the second lap bends the same way as the first.
    assert.equal(drive(createRace('neon', { mode }), RACE_TRACKS.neon.length + 680, 88, {}, { seconds: .5 }).x, first, mode);
  }
});

test('cornering is the same at 30, 60 and 120 Hz: released and with a held lock', () => {
  const at = input => [30, 60, 120].map(hz => drive(createRace('neon', { mode: 'time' }), 1778, 85, input, { hz, seconds: .5 }).x);
  const released = at({}), held = at({ steer: .3 });
  assert.ok(released.every(x => x > 5), `released: ${released}`);
  assert.ok(Math.max(...released) - Math.min(...released) < .02, `released: ${released}`);
  assert.ok(held.every((x, i) => x > released[i]), `held .3 toward the outside goes wider: ${held}`);
  assert.ok(Math.max(...held) - Math.min(...held) < .12, `held .3: ${held}`);
});

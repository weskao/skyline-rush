import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace, RACE_TRACKS } from '../src/game.js';
import { createInteractiveTutorial } from '../src/interactive-tutorial.ts';

// Owner, 2026-11-28 (sixth report): a bend never moves the car sideways; only the player does.
function drive(race, distance, speed, input = {}, { altitude = 0, hz = 60, seconds = 1 } = {}) {
  Object.assign(race, { phase: 'racing', traffic: [], rivals: [], rings: [], pickups: [] });
  Object.assign(race.player, { distance, speed, altitude, x: 0, steering: 0, cooldown: 2 });
  for (let i = 0; i < hz * seconds; i++) stepRace(race, { throttle: true, ...input }, 1 / hz);
  return race.player.x;
}

test('Neon corners never move a released car, in either direction, and steering keeps its authority', () => {
  const race = () => createRace('neon', { mode: 'time' });
  // 10 km lap (2026-11-15): underpass right corner 663-942 and night-market left bend 1685-1932.
  assert.equal(drive(race(), 1700, 88), 0, 'the night-market left bend');
  assert.equal(drive(race(), 680, 88), 0, 'the underpass right corner');
  assert.ok(drive(race(), 1700, 88, { steer: -1 }, { seconds: .25 }) < -1, 'full steering moves the car left');
  assert.ok(drive(race(), 680, 88, { steer: 1 }, { seconds: .25 }) > 1, 'full steering moves the car right');
});

test('the grid, the tutorial and a slow car are never moved by a corner', () => {
  assert.equal(drive(createRace('neon', { mode: 'time' }), 40, 88, {}, { seconds: 1 / 60 }), 0);
  assert.equal(drive(createInteractiveTutorial().race, 330, 88, {}, { seconds: 1 / 60 }), 0);
  assert.equal(drive(createRace('neon', { mode: 'time' }), 680, 24), 0);
});

test('a flying car keeps its lane through a corner, as a grounded car does', () => {
  const race = () => createRace('neon', { mode: 'time' });
  assert.equal(drive(race(), 680, 88, {}, { altitude: 8, seconds: .5 }), 0);
  assert.equal(drive(race(), 680, 88, {}, { seconds: .5 }), 0);
});

test('both streaming modes keep a released car in its lane beyond the original finish', () => {
  for (const mode of ['endless', 'elimination']) {
    // Neon is a closed lap (layout 7): the second lap bends the same way as the first.
    assert.equal(drive(createRace('neon', { mode }), RACE_TRACKS.neon.length + 680, 88), 0, mode);
  }
});

test('cornering is the same at 30, 60 and 120 Hz: released keeps x, a held lock moves alike', () => {
  const at = input => [30, 60, 120].map(hz => drive(createRace('neon', { mode: 'time' }), 1778, 85, input, { hz }));
  assert.deepEqual(at({}), [0, 0, 0]);
  const held = at({ steer: .3 });
  assert.ok(held.every(x => x > 2), `held .3: ${held}`);
  assert.ok(Math.max(...held) - Math.min(...held) < .12, `held .3: ${held}`);
});

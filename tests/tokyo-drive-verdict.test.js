import test from 'node:test';
import assert from 'node:assert/strict';
import { tokyoDriveVerdict, isFlightCorridorSample, holdFly, flightHeight, shortcutHeight } from '../scripts/tokyo-drive-verdict.mjs';
import { stepRace } from '../src/game.js';
import { createRace } from '../src/race-factory.ts'; // the page's race: rail bridges over the corridor are solid

const base = { route: 'main', finished: true, resultsVisible: true, errors: [], branchTransitions: [], flight: {}, resets: 0 };
const A = { id: 'A', enter: 1953, exit: 2833 };
const B = { id: 'B', enter: 7214, exit: 8082 };

test('results must actually appear; failed render or partial probe cannot count', () => {
  assert.equal(tokyoDriveVerdict(base).complete, true);
  assert.equal(tokyoDriveVerdict({ ...base, resultsVisible: false }).complete, false);
  assert.equal(tokyoDriveVerdict({ ...base, errors: ['WebGL context lost'] }).complete, false);
  assert.equal(tokyoDriveVerdict({ ...base, resets: 1 }).complete, false);
  assert.equal(tokyoDriveVerdict({ ...base, partial: true }).complete, false);
});

test('requested ground shortcut needs both transitions in order and the correct ID', () => {
  assert.equal(tokyoDriveVerdict({ ...base, route: 'A', branchTransitions: [A] }).complete, true);
  assert.equal(tokyoDriveVerdict({ ...base, route: 'B', branchTransitions: [B] }).complete, true);
  for (const branchTransitions of [[], [A], [{ ...B, exit: null }], [{ ...B, exit: B.enter - 1 }], [B, A]]) {
    assert.equal(tokyoDriveVerdict({ ...base, route: 'B', branchTransitions }).complete, false);
  }
  assert.equal(tokyoDriveVerdict({ ...base, branchTransitions: [A] }).complete, false);
});

test('FLY held outside the official corridor does not count; actual rejoin and touchdown are required', () => {
  const flight = sampledFlight();
  assert.equal(tokyoDriveVerdict({ ...base, route: 'flight', flight }).complete, true);
  for (const observed of [
    { heldFrom: 2450, heldUntil: 3300, airborneFrames: 80 },
    { ...flight, runs: [{ ...flight.runs[0], exit: null }] },
    { ...flight, runs: [{ ...flight.runs[0], beforeEntry: 2520, enter: 2523 }] },
    { ...flight, runs: [{ ...flight.runs[0], exit: 2890 }] },
    { ...flight, runs: [flight.runs[0], flight.runs[0]] },
    { ...flight, touchdown: null },
    { ...flight, touchdown: 2800 },
  ]) assert.equal(tokyoDriveVerdict({ ...base, route: 'flight', flight: observed }).complete, false);
  assert.equal(tokyoDriveVerdict({ ...base, flight }).complete, false);
});

test('the drive holds one height through the whole flight corridor on the native physics', () => {
  const race = createRace('tokyo'), p = race.player, gate = race.sections.find(section => section.type === 'shortcut');
  race.phase = 'racing'; p.distance = 2300; p.speed = 88; p.x = gate.x;
  const outside = [];
  for (let i = 0, fly = false; i < 600 && p.distance < gate.to; i++) {
    if (i % 3 === 0) fly = holdFly(p, flightHeight(gate, race.roofs)); // the page reads the car once per drawn frame, not per step
    stepRace(race, { throttle: true, fly }, 1 / 60);
    if (p.distance >= gate.from && p.distance < gate.to && !isFlightCorridorSample(p, gate, 3, 2.5)) outside.push(`${p.distance.toFixed(0)} m at ${p.altitude.toFixed(1)} m`);
  }
  assert.ok(p.distance >= gate.to, `stopped at ${p.distance}`);
  assert.deepEqual(outside, [], 'the car left the corridor');
});

test('a flown shortcut holds its height, meets each deck once at most and still rejoins the road', () => {
  // A's decks leave 6.65 and 5.45 m, B's 1.36, 3.01, 2.88, 5.48 and 6.62 m: at 8 m every one of them is a wall.
  for (const [id, from, height, walls] of [['A', 1950, 5, 0], ['A', 1950, 8, 2], ['B', 7210, 1, 0], ['B', 7210, 8, 5]]) {
    const race = createRace('tokyo'), p = race.player;
    race.phase = 'racing'; Object.assign(race, { rivals: [], traffic: [], rings: [], pickups: [], hazards: [] });
    Object.assign(p, { distance: from + 1, x: 0, speed: 60, tokyoShortcut: id });
    let hits = 0, top = 0;
    for (let i = 0, fly = false; i < 60 * 90 && p.tokyoShortcut; i++) {
      if (i % 3 === 0) fly = holdFly(p, shortcutHeight(p, height, race.roofs));
      const before = p.speed;
      stepRace(race, { throttle: true, fly }, 1 / 60);
      if (before - p.speed > 10) hits++;
      top = Math.max(top, p.altitude);
    }
    assert.equal(p.tokyoShortcut, undefined, `${id} at ${height} m stopped at ${p.distance.toFixed(0)} m`);
    assert.ok(Math.abs(top - height) < 1, `${id}: reached ${top.toFixed(1)} m, wanted ${height}`);
    assert.ok(walls ? hits > 0 && hits <= walls : hits === 0, `${id} at ${height} m met ${hits} decks, expected up to ${walls}`);
  }
});

test('corridor evidence resolves sampled position against the authored gate, not a stale tick flag', () => {
  const gate = { from: 2450, to: 2950, x: 7.5, altitude: 6 };
  const inside = { distance: 2451.139, x: 7.469, altitude: 4.9975, inShortcut: false };
  const witness = (car) => isFlightCorridorSample(car, gate, 3, 2.5);
  assert.equal(witness(inside), true, 'native position crossed into the gate before inShortcut refreshes');
  assert.equal(witness({ ...inside, distance: 2950.2, inShortcut: true }), false, 'late tick flag cannot extend the gate');
  assert.equal(witness({ ...inside, x: 0, inShortcut: true }), false, 'outside-corridor keyboard diagnostics do not count');
  assert.equal(witness({ ...inside, altitude: 9, inShortcut: true }), false, 'above the authored corridor does not count');
  assert.equal(witness({ ...inside, tokyoShortcut: 'B' }), false, 'a separate ground shortcut does not count');
});

function sampledFlight() {
  const from = 2450, to = 2950, stepSeconds = 1 / 60;
  const trace = Array.from({ length: to - from + 2 }, (_, tick) => {
    const distance = from - 1 + tick;
    return { tick, distance, elapsed: 50 + tick * stepSeconds, speed: 60, inside: distance >= from && distance < to };
  });
  return { gate: { from, to }, stepSeconds, runs: [{ beforeEntry: from - 1, enter: from, last: to - 1, exit: to, trace }], touchdown: 3047.8 };
}

test('endpoint brackets and visible Results cannot hide missing native flight steps', () => {
  const flight = sampledFlight();
  const [run] = flight.runs;
  const sparse = { ...run, last: run.enter, trace: [run.trace[0], run.trace[1], run.trace.at(-1)] };
  const missingStep = { ...run, trace: run.trace.filter((_, tick) => tick !== 250) };
  const elapsedGap = { ...run, trace: run.trace.map((sample, tick) => tick >= 250 ? { ...sample, elapsed: sample.elapsed + flight.stepSeconds } : sample) };
  const fasterThanPhysics = { ...run, trace: run.trace.map((sample, tick) => tick === 250 ? { ...sample, distance: sample.distance + 0.75 } : sample) };
  const brieflyOutside = { ...run, trace: run.trace.map((sample, tick) => tick === 250 ? { ...sample, inside: false } : sample) };
  for (const invalid of [sparse, missingStep, elapsedGap, fasterThanPhysics, brieflyOutside]) {
    assert.equal(tokyoDriveVerdict({ ...base, route: 'flight', flight: { ...flight, runs: [invalid] } }).complete, false);
  }
});

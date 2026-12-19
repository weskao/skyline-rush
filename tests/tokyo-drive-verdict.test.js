import test from 'node:test';
import assert from 'node:assert/strict';
import { tokyoDriveVerdict } from '../scripts/tokyo-drive-verdict.mjs';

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
  const flight = { gate: { from: 2450, to: 2950 }, runs: [{ beforeEntry: 2448, enter: 2450.1, last: 2948, exit: 2951.2 }], touchdown: 3047.8 };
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

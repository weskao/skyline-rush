import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRace } from '../src/game.js';
import { orientTokyoRailChase } from '../src/race-camera.ts';
import { tokyoRailBridges } from '../src/tokyo-rail-bridge.ts';

const { sections } = createRace('tokyo', { mode: 'classic' });
const [high, low] = tokyoRailBridges().filter(row => row.solid && row.across && row.at > 2450 && row.at < 2950);
const H = 390 / 844, W = 16 / 9;
const vehicle = new Vector3(13, 6.25, -7), stockEye = new Vector3(11, 10, 4);
function pose(metres, aspect = H, inFlight = true, altitude = 6.25, normalMotion = true) {
  const eye = stockEye.clone(), look = new Vector3(12, 7, -21);
  const weight = orientTokyoRailChase(eye, look, vehicle, [1, 0, 0], sections, metres, altitude, aspect,
    [0, 0, -1], inFlight, false, 0, normalMotion);
  return { eye, look, weight };
}
const xyz = v => v.toArray().map(n => +n.toFixed(8));

test('portrait flight stays behind and inland of the vehicle through both edges of the higher rail deck', () => {
  for (const metres of [high.from - 2, high.at, high.to + 1, high.to + 4]) {
    const { eye, look, weight } = pose(metres);
    assert.equal(weight, 1);
    assert.deepEqual(xyz(eye.clone().sub(vehicle)), [-3, 1.7, 9]);
    assert.deepEqual(look.toArray(), vehicle.toArray());
  }
  assert.deepEqual(vehicle.toArray(), [13, 6.25, -7]);
});

test('first deck portrait correction eases in and out and does not move other chase rigs', () => {
  const start = pose(high.from - 20), entry = pose(high.from - 10);
  const exit = pose(high.to + 24), end = pose(high.to + 32);
  assert.equal(start.weight, 0);
  assert.equal(end.weight, 0);
  for (const p of [entry, exit]) {
    assert.ok(p.weight > 0 && p.weight < 1);
    assert.ok(p.eye.x < stockEye.x && p.eye.x > vehicle.x - 3);
    assert.ok(p.eye.z < stockEye.z && p.eye.z > vehicle.z + 9);
  }
  for (const p of [start, end, pose(high.at, W), pose(high.at, H, false), pose(high.at, H, true, 0.5)]) {
    assert.equal(p.weight, 0);
    assert.deepEqual(xyz(p.eye), xyz(stockEye));
  }
  assert.deepEqual(xyz(pose(low.at).eye), xyz(pose(low.at, W).eye));
  assert.ok(pose(low.at).eye.x > vehicle.x);
});

test('wide normal-motion chase looks inward only while the car flies safely under the lower rail', () => {
  const altitude = 4.575;
  for (const metres of [low.at - 2.5, low.at + 3.4]) {
    const { eye, look, weight } = pose(metres, W, true, altitude, true);
    assert.equal(weight, 1);
    assert.deepEqual(xyz(eye.clone().sub(vehicle)), [-3, 1.7, 9]);
    assert.deepEqual(look.toArray(), vehicle.toArray());
  }
  for (const metres of [low.from - 20, low.to + 32]) {
    const normal = pose(metres, W, true, altitude, true);
    assert.equal(normal.weight, 0);
    assert.deepEqual(xyz(normal.eye), xyz(stockEye));
  }
  assert.ok(pose(low.at, W, true, altitude, false).eye.x > vehicle.x, 'Reduced Motion keeps its previous eye');
  assert.ok(pose(low.at, H, true, altitude, true).eye.x > vehicle.x, 'portrait keeps its previous lower-rail eye');
  assert.ok(pose(low.at, W, true, low.under - 1.5, true).eye.x > vehicle.x, 'higher flight keeps its previous eye');
  const eased = pose(low.at, W, true, low.under - 1.75, true);
  assert.ok(eased.eye.x > vehicle.x - 3 && eased.eye.x < pose(low.at, W, true, altitude, false).eye.x);
});


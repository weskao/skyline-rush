import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRace } from '../src/game.js';
import { orientTokyoRailChase } from '../src/race-camera.ts';
import { tokyoRailBridges } from '../src/tokyo-rail-bridge.ts';

// A car that holds FLY outside the flight corridor (`inShortcut` false: |x - 7.5| >= 3 m) used to keep the stock chase
// eye 3.7 m above it. Under the lower rail deck that eye sits above the soffit, so the sightline runs through the deck
// (Tokyo 2.599 km, every viewport and motion setting: the whole body hidden behind the deck).
const { sections } = createRace('tokyo', { mode: 'classic' });
const low = tokyoRailBridges().find(row => row.solid && row.across && row.under < 7.2 && row.at > 2450 && row.at < 2950);
const H = 390 / 844, W = 16 / 9;
const stockEye = (car, back = 11) => new Vector3(car.x - 2, car.y + 3.7, car.z + back);
const xyz = v => v.toArray().map(n => +n.toFixed(6));

function chase(metres, altitude, { aspect = W, normalMotion = true, inShortcut = false, fly = true } = {}) {
  const car = new Vector3(0, altitude, -7), eye = stockEye(car), look = new Vector3(-1, altitude + 1, -21);
  const weight = orientTokyoRailChase(eye, look, car, [1, 0, 0], sections, metres, altitude, aspect,
    [0, 0, -1], inShortcut, fly, 0, normalMotion);
  return { car, eye, look, weight };
}
// The eye-to-car sightline against the deck's solid box (road distance [from, to], y [under, height]); the car is at z = -7.
function sightlineHitsDeck(metres, car, eye) {
  const zOf = d => car.z - (d - metres), z0 = zOf(low.to), z1 = zOf(low.from);
  for (const top of [.3, .8, 1.2]) for (let i = 0; i <= 400; i++) {
    const p = eye.clone().lerp(new Vector3(car.x, car.y + top, car.z), i / 400);
    if (p.z >= z0 && p.z <= z1 && p.y >= low.under && p.y <= low.height) return true;
  }
  return false;
}

test('the lower deck is the one this guard covers', () => {
  assert.ok(low && low.under > 6 && low.under < 7.2 && low.height - low.under > 1);
});

test('a car holding FLY under the lower rail, outside the corridor, keeps an unobstructed chase sightline', () => {
  for (const aspect of [W, H]) for (const normalMotion of [true, false]) for (const altitude of [3.2, 4.6, low.under - 1.5]) {
    for (const metres of [low.from - 6, low.from + .5, low.at, low.to - .5, low.to + 4]) {
      const { car, eye, weight } = chase(metres, altitude, { aspect, normalMotion });
      assert.ok(weight > 0, `eased in at ${metres.toFixed(1)} m, ${altitude} m, aspect ${aspect}`);
      assert.ok(eye.y < low.under - .2, `eye stays under the soffit at ${metres.toFixed(1)} m, ${altitude} m`);
      assert.equal(sightlineHitsDeck(metres, car, eye), false,
        `sightline clear at ${metres.toFixed(1)} m, ${altitude} m, aspect ${aspect}, normalMotion ${normalMotion}`);
    }
  }
});

test('the under-deck eye eases in and out and leaves every other flight alone', () => {
  const far = chase(low.from - 20, 4.6), mid = chase(low.from - 10, 4.6), end = chase(low.to + 32, 4.6);
  assert.equal(far.weight, 0);
  assert.equal(end.weight, 0);
  assert.ok(mid.weight > 0 && mid.weight < 1);
  assert.ok(mid.eye.y < stockEye(mid.car).y && mid.eye.y > chase(low.at, 4.6).eye.y);
  for (const p of [chase(low.at, 0.5), chase(low.at, low.height + 1.5), chase(low.from - 40, 4.6), chase(low.at, 4.6, { fly: false })]) {
    assert.equal(p.weight, 0, 'grounded, above the deck, far from it or not flying: untouched');
    assert.deepEqual(xyz(p.eye), xyz(stockEye(p.car)));
  }
});

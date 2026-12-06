import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRace, startRace, stepRace, MAX_SPEED } from '../src/game.js';
import { AUTO_MAX_SPEED, BOOST_CAP_BONUS } from '../src/drive-rules.ts';
import { prepareTutorialInput } from '../src/interactive-tutorial.ts';

// AUTO (F2) drives the throttle for the player; it tops out below the manual throttle so holding gas, BOOST and NITRO still pay.
function drive(seconds, raw, auto) {
  const race = createRace();
  startRace(race);
  for (let f = 0; f < 186; f++) stepRace(race, {}, 1 / 60);
  Object.assign(race, { traffic: [], pickups: [], rings: [], rivals: [] });
  let top = 0;
  for (let f = 0; f < seconds * 60; f++) {
    stepRace(race, prepareTutorialInput({ ...raw }, auto), 1 / 60);
    top = Math.max(top, race.player.speed);
  }
  return top;
}

test('AUTO cap is 288 km/h, below the manual throttle and BOOST caps', () => {
  assert.equal(Math.round(AUTO_MAX_SPEED * 3.6), 288);
  assert.ok(AUTO_MAX_SPEED < MAX_SPEED && MAX_SPEED < MAX_SPEED + BOOST_CAP_BONUS);
});

test('AUTO alone never passes its cap, but reaches it', () => {
  const top = drive(12, {}, true);
  assert.ok(top <= AUTO_MAX_SPEED + 1e-9 && top > AUTO_MAX_SPEED - 1, `AUTO top ${top}`);
});

test('holding the throttle yourself lifts the AUTO cap to the normal one', () => {
  const top = drive(12, { throttle: true }, true);
  assert.ok(top > AUTO_MAX_SPEED + 4 && top <= MAX_SPEED + 1e-9, `manual top ${top}`);
});

test('BOOST under AUTO still runs to the BOOST cap', () => {
  const top = drive(8, { boost: true }, true);
  assert.ok(top > MAX_SPEED, `boost top ${top}`);
});

test('braking hands control back and marks nothing as AUTO', () => {
  const input = prepareTutorialInput({ brake: true }, true);
  assert.equal(input.throttle, undefined);
  assert.equal(input.autoThrottle, undefined);
});

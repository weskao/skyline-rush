import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRace, startRace, stepRace, requestRaceReset, MAX_SPEED, TRICK_ROLL_TIME } from '../src/game.js';
import { AUTO_MAX_SPEED, BOOST_CAP_BONUS } from '../src/drive-rules.ts';
import { prepareTutorialInput } from '../src/interactive-tutorial.ts';

function racing(track = 'coast', hz = 60) {
  const race = createRace(track);
  startRace(race);
  while (race.phase === 'countdown') stepRace(race, {}, 1 / hz);
  Object.assign(race, { traffic: [], pickups: [], rings: [], rivals: [], hazards: [] });
  return race;
}

function drive(seconds, raw, auto, race = racing(), hz = 60) {
  const input = prepareTutorialInput({ ...raw }, auto);
  let top = 0;
  for (let f = 0; f < Math.round(seconds * hz); f++) {
    stepRace(race, input, 1 / hz);
    top = Math.max(top, race.player.speed);
  }
  return top;
}

test('AUTO cap is 288 km/h, below the manual throttle and BOOST caps', () => {
  assert.equal(Math.round(AUTO_MAX_SPEED * 3.6), 288);
  assert.ok(AUTO_MAX_SPEED < MAX_SPEED && MAX_SPEED < MAX_SPEED + BOOST_CAP_BONUS);
});

// These longer exact-speed cases start on straight sections so rail impacts cannot change the measured speed.
test('AUTO cruises until five racing seconds idle, then slows smoothly to 288 km/h', () => {
  for (const [track, hz] of [['neon', 30], ['spiral', 60], ['tokyo', 120]]) {
    const race = racing(track, hz);
    race.player.speed = MAX_SPEED;
    drive(5 - 1 / hz, {}, true, race, hz);
    assert.equal(race.player.speed, MAX_SPEED, `${track} at ${hz} Hz before the timeout`);
    race.phase = 'paused';
    drive(6, {}, true, race, hz);
    assert.equal(race.player.speed, MAX_SPEED, 'pause freezes the inactivity timer');
    race.phase = 'racing';
    drive(2 / hz, {}, true, race, hz);
    assert.ok(race.player.speed < MAX_SPEED && race.player.speed > AUTO_MAX_SPEED, `${track} slows progressively after five seconds`);
    drive(1, {}, true, race, hz);
    assert.equal(race.player.speed, AUTO_MAX_SPEED, `${track} settles at 288 km/h`);
  }
});

test('both steering directions restore AUTO cruising and restart the five-second grace period', () => {
  const race = racing('spiral');
  drive(12, {}, true, race);
  assert.equal(race.player.speed, AUTO_MAX_SPEED);
  const x = race.player.x;
  drive(0.3, { steer: -1 }, true, race);
  assert.ok(race.player.x < x);
  drive(2, {}, true, race);
  assert.equal(race.player.speed, MAX_SPEED, 'left input lifts the penalty');
  const left = race.player.x;
  drive(0.3, { steer: 1 }, true, race);
  drive(4.9, {}, true, race);
  assert.ok(race.player.x > left);
  assert.equal(race.player.speed, MAX_SPEED, 'right input starts a fresh grace period');
  drive(1, {}, true, race);
  assert.equal(race.player.speed, AUTO_MAX_SPEED, 'another idle period reapplies the penalty');
});

test('powered flight restores 317 km/h on AUTO without BOOST or NITRO', () => {
  const race = racing();
  drive(8, {}, true, race);
  assert.equal(race.player.speed, AUTO_MAX_SPEED);
  drive(0.8, { fly: true }, true, race);
  assert.ok(race.player.thrusting && race.player.altitude > 0);
  assert.equal(Math.round(race.player.speed * 3.6), 317);
  drive(6, {}, true, race);
  assert.equal(race.player.speed, AUTO_MAX_SPEED, 'coasting after releasing FLY becomes idle');
  assert.equal(race.player.nitroUses, 0);
});

test('a short drift restores 317 km/h after release without any speed bonus', () => {
  const race = racing();
  drive(8, {}, true, race);
  assert.equal(race.player.speed, AUTO_MAX_SPEED);
  drive(0.3, { brake: true, steer: 1 }, true, race);
  assert.equal(race.player.drift?.dir, 1);
  drive(0.8, {}, true, race);
  assert.equal(race.player.drift, null);
  assert.equal(race.player.miniBoostEvent, null, 'this drift is too short to earn a speed bonus');
  assert.equal(race.player.nitroUses, 0);
  assert.equal(Math.round(race.player.speed * 3.6), 317);
});

test('an airborne barrel roll counts until the rotation completes', () => {
  const race = racing();
  drive(8, {}, true, race);
  assert.equal(race.player.speed, AUTO_MAX_SPEED);
  drive(0.8, { fly: true }, true, race);
  drive(0.1, { steer: -1 }, true, race);
  drive(1 / 60, { steer: 1 }, true, race);
  assert.equal(race.player.trick?.done, false);

  drive(TRICK_ROLL_TIME + 4.8, {}, true, race);
  assert.equal(race.player.nitroUses, 0);
  assert.equal(race.player.miniBoostEvent, null);
  assert.equal(Math.round(race.player.speed * 3.6), 317, 'the grace period begins when the roll ends');
  drive(0.8, {}, true, race);
  assert.equal(race.player.speed, AUTO_MAX_SPEED);
});

test('manually resetting the vehicle restarts the AUTO grace period', () => {
  const race = racing('spiral');
  drive(8, {}, true, race);
  assert.equal(race.player.speed, AUTO_MAX_SPEED);
  assert.equal(requestRaceReset(race), true);
  for (let frame = 0; frame < 600 && race.player.recovery; frame++) drive(1 / 60, {}, true, race);
  assert.ok(!race.player.recovery, 'the vehicle has returned to the road');
  drive(4, {}, true, race);
  assert.equal(Math.round(race.player.speed * 3.6), 317);
  drive(4, {}, true, race);
  assert.equal(race.player.speed, AUTO_MAX_SPEED);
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

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace, requestRaceReset, RACE_TRACKS } from '../src/game.js';
import { propTouches } from '../src/car-collisions.js';
import { hazardReach } from '../src/hazard-race.ts';

// A reset never seats the car inside danger (rule: .claude/rules/safe-respawn.md). Every seat chooser (R, the automatic
// reset after a train hit, gap and span falls) goes through the one reseat in stepRace, on every track.
const DT = 1 / 60;

function fresh(trackId) {
  const race = createRace(trackId, { mode: 'custom', rivals: 0, traffic: 'off', items: false });
  race.phase = 'racing';
  Object.assign(race, { rings: [], pickups: [], traffic: [], rivals: [], hazards: [], props: [] });
  return race;
}

/** Where R would seat a car stopped at `distance` with nothing in the way. */
function plainSeat(trackId, distance) {
  const race = fresh(trackId);
  Object.assign(race.player, { distance, x: 0, altitude: 0, speed: 0 });
  assert.ok(requestRaceReset(race));
  return race.player.recovery.seat.distance;
}

/** Reset with `setup` applied, then step until seated and settled; every frame after the reseat must be clear. */
function resetAround(trackId, distance, setup) {
  const race = fresh(trackId), car = race.player;
  Object.assign(car, { distance, x: 0, altitude: 0, speed: 0 });
  setup(race);
  assert.ok(requestRaceReset(race));
  const frames = [];
  while (car.recovery) {
    stepRace(race, {}, DT);
    if (!car.recovery || car.recovery.reseated) {
      const frame = { distance: car.distance, x: car.x, altitude: car.altitude, elapsed: race.elapsed };
      frames.push({ ...frame, touching: race.props.filter(prop => propTouches(prop, frame, frame.distance)) }); // props as they are this frame
    }
  }
  return { race, frames };
}

const linear = Object.keys(RACE_TRACKS).filter(id => !fresh(id).course);

test('a reset never seats the car inside a solid prop at the default seat, on every track (d)', () => {
  assert.ok(linear.length >= 5, `${linear.length} linear tracks`);
  for (const trackId of linear) {
    const distance = Math.min(2000, RACE_TRACKS[trackId].length / 2), seat = plainSeat(trackId, distance);
    const block = { from: seat - 4, to: seat + 4, left: -3, right: 3, bottom: 0, top: 4, kind: 'test block' };
    const { frames } = resetAround(trackId, distance, race => { race.props = [block]; });
    for (const frame of frames) assert.equal(frame.touching.length, 0, `${trackId}: seated inside the block at ${frame.distance.toFixed(1)} m`);
    const at = frames[0].distance;
    assert.ok(at < block.from && at > block.from - 12, `${trackId}: moved back to the nearest clear station (${at.toFixed(1)} m, block from ${block.from})`);
  }
});

test('a reset never seats the car on a blocking hazard, on every track (d)', () => {
  for (const trackId of linear) {
    const distance = Math.min(2000, RACE_TRACKS[trackId].length / 2), seat = plainSeat(trackId, distance);
    const hazard = { distance: seat, x: 0, halfWidth: 1.6, kind: 'barrier' };
    const { frames } = resetAround(trackId, distance, race => { race.hazards = [hazard]; });
    const reach = hazardReach(hazard) + .85;
    for (const frame of frames) assert.ok(Math.abs(frame.distance - hazard.distance) > 2.2 || Math.abs(frame.x - hazard.x) >= reach, `${trackId}: seated on the hazard`);
  }
});

test('a reset never seats the car in a moving prop\'s swept path while it lands (d)', () => {
  for (const trackId of linear) {
    const distance = Math.min(2000, RACE_TRACKS[trackId].length / 2), seat = plainSeat(trackId, distance);
    // A part 10 m ahead of the seat running back at 40 m/s reaches the seat while the car settles; the race moves it.
    const part = { from: seat + 10, to: seat + 18, left: -2, right: 2, bottom: 0, top: 3, kind: 'test runner', speed: -40 };
    const { frames } = resetAround(trackId, distance, race => {
      race.props = [part];
      let last = race.elapsed;
      race.moveProps = ({ elapsed: time }) => { part.from += part.speed * (time - last); part.to += part.speed * (time - last); last = time; };
    });
    for (const frame of frames.filter(f => f.altitude > 0)) {
      assert.equal(frame.touching.length, 0, `${trackId}: the runner swept the landing car at ${frame.distance.toFixed(1)} m`);
    }
  }
});

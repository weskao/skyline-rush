import assert from 'node:assert/strict';
import test from 'node:test';
import { openingLocation } from '../src/cinematic-locations.ts';
import { OPENING } from '../src/cinematic-shots.ts';

const starts = new Map();
let total = 0;
for (const shot of OPENING) { starts.set(shot.id, total); total += shot.ms; }
/** Film time `ms` into a shot. */
const at = (id, ms = 0) => starts.get(id) + ms;
const loc = (id, ms = 0) => openingLocation(at(id, ms));
const last = id => OPENING.find(shot => shot.id === id).ms - 1;

test('opening uses the actual studio, Tokyo, Coast and finally the unchanged Home', () => {
  const venues = OPENING.map(shot => [loc(shot.id).venue, loc(shot.id, shot.ms - 1).venue]);
  assert.deepEqual(venues.map(([first]) => first),
    ['garage', 'garage', 'garage', 'garage', 'tokyo', 'tokyo', 'tokyo', 'tokyo', 'tokyo', 'coast', 'coast', 'coast', 'home']);
  for (const [first, end] of venues) assert.equal(first, end, 'a shot never changes place');
  assert.equal(openingLocation(total), null);
});

test('Tokyo moves forward across the tower cut, then continuously through drift, nitro and boost; Coast flight neither mutates nor jumps back to ground', () => {
  const a = loc('06-tokyo-night'), b = loc('07-drift', 600), c = loc('08-nitro', 600), d = loc('08b-boost', 900);
  assert.ok(a.distance < b.distance && b.distance < c.distance && c.distance < d.distance);
  assert.ok(b.steering !== 0);
  const lift = loc('09-rocket-flight'), flight = loc('09-rocket-flight', 1400), reveal = loc('10-skyline-reveal', 500);
  assert.equal(lift.altitude, 0);
  assert.ok(flight.altitude > 6 && reveal.altitude >= flight.altitude);
  assert.ok(flight.thrusting && reveal.thrusting);
  assert.ok(flight.distance < reveal.distance);
  assert.deepEqual(loc('12-main-menu'), { venue: 'home' });
});

test('NITRO, BOOST and FLY are three separate beats, each with its own trigger', () => {
  const drift = loc('07-drift', 600), nitro = loc('08-nitro', 600), coast = loc('08b-boost', 200), boost = loc('08b-boost', 900), fly = loc('09-rocket-flight', 700);
  assert.deepEqual([drift.nitro, drift.boosting, drift.thrusting], [false, false, false]);
  assert.deepEqual([nitro.nitro, nitro.boosting, nitro.thrusting], [true, false, false], 'NITRO alone');
  assert.deepEqual([coast.nitro, coast.boosting], [false, false], 'the nitro burns out before the pickup');
  assert.deepEqual([boost.nitro, boost.boosting, boost.thrusting], [false, true, false], 'BOOST alone');
  assert.deepEqual([fly.nitro, fly.boosting, fly.thrusting], [false, false, true], 'FLY alone');
  // Each ignition coincides with its shot's authored camera hit.
  for (const id of ['08-nitro', '08b-boost']) {
    const hit = OPENING.find(shot => shot.id === id).impact[0].at, key = id === '08-nitro' ? 'nitro' : 'boosting';
    assert.equal(loc(id, hit - 1)[key], false, `${id} is quiet before its hit`);
    assert.equal(loc(id, hit)[key], true, `${id} ignites on its hit`);
  }
  assert.ok(boost.speed > nitro.speed && nitro.speed > drift.speed, 'each beat is faster than the last');
});

test('track casts are memoized for a shot sequence, isolated from each other and from Home', async () => {
  const { createCinematicRehearsal } = await import('../src/cinematic-rehearsal.ts');
  const cast = createCinematicRehearsal();
  const tokyo = cast.road(loc('05-launch'));
  const coast = cast.road(loc('09-rocket-flight', 1400));
  assert.notEqual(coast, tokyo);
  assert.equal(coast.trackId, 'coast');
  assert.equal(tokyo.trackId, 'tokyo');
  assert.equal(cast.road(loc('08-nitro', 600)), tokyo);
  assert.equal(tokyo.phase, 'ready');
  assert.equal(tokyo.elapsed, 0);
  assert.equal(tokyo.player.nitroTime, 1);
  assert.equal(tokyo.player.boosting, false);
  assert.equal(cast.road(loc('10-skyline-reveal', 200)), coast);
  assert.ok(coast.player.thrusting && coast.player.altitude > 6);
  assert.equal(cast.road(loc('12-main-menu', 800)), null);
  cast.clear();
  assert.notEqual(cast.road(loc('05-launch')), tokyo);
});

test('the rehearsal car shows BOOST without NITRO and adds nothing foreign to the player', async () => {
  const { createCinematicRehearsal } = await import('../src/cinematic-rehearsal.ts');
  const { createRace } = await import('../src/game.js');
  const cast = createCinematicRehearsal(), keys = Object.keys(createRace('tokyo').player).sort();
  const race = cast.road(loc('08b-boost', 900));
  assert.deepEqual([race.player.boosting, race.player.nitroTime], [true, 0]);
  assert.ok(race.player.fuel > 0, 'BOOST burns fuel it actually has');
  assert.deepEqual(Object.keys(race.player).sort(), keys, 'no film-only field leaks onto the car');
  assert.deepEqual(Object.keys(cast.road(loc('10-skyline-reveal', 1900)).player).sort(), keys);
  assert.deepEqual([cast.road(loc('07-drift', 600)).player.boosting, race.player.nitroTime], [false, 0], 'a replayed film starts clean');
});

test('opening borrows the unanimated dark showroom base without retheming the inspection view', async () => {
  const { createCinematicRehearsal } = await import('../src/cinematic-rehearsal.ts');
  const { garagePreset } = await import('../src/garage-camera.ts');
  assert.equal(createCinematicRehearsal().studio.showroom, true);
  assert.equal(createCinematicRehearsal().studio.autoRotate, false);
  assert.equal(garagePreset('front').showroom, undefined);
});

test('Tokyo launches into the skyline at the real tower approach before cutting to the lit station', async () => {
  const { TOKYO_RAIL, TOKYO_TOWER, isTokyoStationDistrict } = await import('../src/tokyo-layout.ts');
  const launch = loc('05-launch'), night = loc('06-tokyo-night', 600), drift = loc('07-drift', 600), boost = loc('08b-boost', last('08b-boost'));
  assert.ok(launch.speed < 15, 'the launch starts from a crawl');
  assert.ok(night.distance > 3400 && night.distance < TOKYO_TOWER.preview);
  for (const beat of [drift, boost]) assert.ok(isTokyoStationDistrict(beat.distance));
  assert.ok(drift.distance > TOKYO_RAIL.from, 'drift passes under the rail lights');
  assert.ok(boost.distance < TOKYO_RAIL.to, 'boost remains in the authored station corridor');
  for (const [from, to] of [['05-launch', '07-drift'], ['07-drift', '09-rocket-flight'], ['09-rocket-flight', '12-main-menu']]) {
    for (let ms = at(from); ms < at(to) - 16; ms += 16) {
      const a = openingLocation(ms), b = openingLocation(ms + 16);
      assert.ok(b.distance >= a.distance && b.distance - a.distance < 2, `${ms} ms: one continuous run along the same real road`);
      assert.ok(Math.abs(b.speed - a.speed) < 1.2, `${ms} ms: no jump in wheel speed`);
    }
  }
});

test('only the three outgoing Coast opening shots protect the car from daylight glare', () => {
  for (const shot of OPENING) {
    const coast = ['09-rocket-flight', '10-skyline-reveal', '11-logo-reveal'].includes(shot.id);
    for (const ms of [0, shot.ms / 2, shot.ms - 1]) assert.equal(loc(shot.id, ms).protectHighlights === true, coast, shot.id);
  }
});

test('the Coast car lands inside the aerial shot and rolls to rest under the title without changing station', () => {
  const hit = OPENING.find(shot => shot.id === '10-skyline-reveal').impact[0].at;
  const descent = loc('10-skyline-reveal', hit - 300), touch = loc('10-skyline-reveal', hit);
  assert.ok(descent.altitude > 0 && descent.verticalSpeed < 0, 'show the descent before landing');
  assert.equal(descent.thrusting, false, 'the powered flight ends before landing');
  assert.ok(touch.altitude === 0 && touch.landed === true && loc('10-skyline-reveal', hit - 16).landed !== true);
  assert.ok(touch.speed > 15, 'it lands rolling, not hovering to a stop');
  const edit = loc('10-skyline-reveal', last('10-skyline-reveal')), title = loc('11-logo-reveal');
  assert.ok(Math.abs(edit.distance - title.distance) < .1, 'no teleport at the edit');
  assert.ok(Math.abs(edit.speed - title.speed) < .5, 'wheel speed carries across the edit');
  const rest = loc('11-logo-reveal', last('11-logo-reveal'));
  assert.equal(rest.speed, 0, 'at rest before the film leaves for Home');
  assert.equal(rest.altitude, 0);
});

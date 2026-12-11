import assert from 'node:assert/strict';
import test from 'node:test';
import { openingLocation } from '../src/cinematic-locations.ts';
test('opening uses the actual studio, Coast, Tokyo and finally the unchanged Home', () => {
  const at = ms => openingLocation(ms)?.venue ?? null;
  assert.deepEqual([0, 1500, 3700, 5999, 6000, 7200, 8500, 9800, 11000, 12900, 15200, 16400, 18000].map(at),
    ['garage', 'garage', 'garage', 'garage', 'coast', 'tokyo', 'tokyo', 'tokyo', 'coast', 'coast', 'coast', 'home', null]);
});
test('Tokyo advances continuously through track, drift and boost; Coast flight neither mutates nor jumps back to ground', () => {
  const a = openingLocation(7200), b = openingLocation(8450), c = openingLocation(9700);
  assert.ok(a.distance < b.distance && b.distance < c.distance);
  assert.ok(b.steering !== 0);
  assert.ok(c.boosting);
  const lift = openingLocation(11000), flight = openingLocation(12850), reveal = openingLocation(14000);
  assert.equal(lift.altitude, 0);
  assert.ok(flight.altitude > 6 && reveal.altitude >= flight.altitude);
  assert.ok(flight.thrusting && reveal.thrusting);
  assert.ok(flight.distance < reveal.distance);
  assert.deepEqual(openingLocation(16400), {venue: 'home'});
});

test('track casts are memoized for a shot sequence, isolated from each other and from Home', async () => {
  const { createCinematicRehearsal } = await import('../src/cinematic-rehearsal.ts');
  const cast = createCinematicRehearsal();
  const coast = cast.road(openingLocation(6000));
  const tokyo = cast.road(openingLocation(7200));
  assert.notEqual(coast, tokyo);
  assert.equal(coast.trackId, 'coast');
  assert.equal(tokyo.trackId, 'tokyo');
  assert.equal(cast.road(openingLocation(9700)), tokyo);
  assert.equal(tokyo.phase, 'ready');
  assert.equal(tokyo.elapsed, 0);
  assert.equal(tokyo.player.nitroTime, 1);
  assert.equal(cast.road(openingLocation(13000)), coast);
  assert.ok(coast.player.thrusting && coast.player.altitude > 6);
  assert.equal(cast.road(openingLocation(17200)), null);
  cast.clear();
  assert.notEqual(cast.road(openingLocation(6000)), coast);
});

test('opening borrows the unanimated dark showroom base without retheming the inspection view', async () => {
  const { createCinematicRehearsal } = await import('../src/cinematic-rehearsal.ts');
  const { garagePreset } = await import('../src/garage-camera.ts');
  assert.equal(createCinematicRehearsal().studio.showroom, true);
  assert.equal(createCinematicRehearsal().studio.autoRotate, false);
  assert.equal(garagePreset('front').showroom, undefined);
});

test('the Tokyo shots travel through the real station approach and lit viaduct', async () => {
  const { TOKYO_RAIL, isTokyoStationDistrict } = await import('../src/tokyo-layout.ts');
  const night = openingLocation(7800), drift = openingLocation(8990), boost = openingLocation(10450);
  for (const beat of [night, drift, boost]) assert.ok(isTokyoStationDistrict(beat.distance));
  assert.ok(drift.distance > TOKYO_RAIL.from, 'drift passes under the rail lights');
  assert.ok(boost.distance < TOKYO_RAIL.to, 'boost remains in the authored station corridor');
});

test('only the three outgoing Coast opening shots protect the car from daylight glare', () => {
  for (const ms of [0, 1450, 3000, 4450, 6000, 7200, 8450, 9700, 16400]) {
    assert.notEqual(openingLocation(ms).protectHighlights, true, String(ms));
  }
  for (const ms of [11000, 12850, 15000]) {
    const shot = openingLocation(ms);
    assert.equal(shot.venue, 'coast');
    assert.equal(shot.protectHighlights, true);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace, RACE_TRACKS } from '../src/game.js';
import { COURSE_TRACKS } from '../src/race-tracks.ts';
import { finishRaceFrame, crossedFinishLine } from '../src/race-finish.js';
import { hasStreamingRouteMap } from '../src/route-map.ts';
import { loadModeBest, recordModeRace } from '../src/history-mode.ts';

test('Elimination keeps the real map on every shared track; only Endless streams', () => {
  for (const id of [...Object.keys(RACE_TRACKS), ...Object.keys(COURSE_TRACKS)]) {
    const classic = createRace(id), knockout = createRace(id, { mode: 'elimination' });
    assert.ok(knockout.elimination);
    assert.equal(knockout.trackId, classic.trackId);
    assert.equal(knockout.endless, undefined, id);
    assert.equal(knockout.length, classic.length, id);
    assert.equal(knockout.layoutSeed, classic.layoutSeed, id);
    assert.deepEqual(knockout.sections, classic.sections, id);
    assert.equal(knockout.course?.graph, classic.course?.graph, id);
    assert.equal(hasStreamingRouteMap(id, 'elimination'), false, id);
    assert.ok(createRace(id, { mode: 'endless' }).endless, id);
  }
});

test('a finite Elimination podium follows the actual crossing order, not the survival clock', () => {
  for (const [id, betterRivals] of [['coast', 2], ['neon', 0]]) {
    const race = createRace(id, { mode: 'elimination' });
    race.phase = 'racing';
    race.elapsed = 59.98;
    race.elimination.nextAt = 60;
    race.player.distance = race.length + 4;
    for (let i = 0; i < betterRivals; i++) race.rivals[i].finishTime = 59 + i * .1;
    finishRaceFrame(race, race.length - 4, .08);
    assert.equal(race.phase, 'finished', id);
    assert.equal(race.player.distance, race.length);
    assert.equal(race.result.position, betterRivals + 1);
    assert.equal(race.result.success, betterRivals === 0);
    assert.equal(race.result.endReason, 'route');
    assert.equal(crossedFinishLine(race.result), true);
    assert.deepEqual(race.elimination.eliminated, []);
    assert.ok(Math.abs(race.result.time - 59.94) < 1e-8);
  }
});

test('a crossing before the knockout in the same frame takes precedence', () => {
  const race = createRace('coast', { mode: 'elimination' });
  race.phase = 'racing'; race.elapsed = 10.03;
  race.player.distance = race.length + 6;
  for (const rival of race.rivals) rival.distance = race.length + 12;
  finishRaceFrame(race, race.length - 2, .08);
  assert.deepEqual(race.elimination.eliminated, []);
  assert.equal(race.result.endReason, 'route');
  assert.ok(race.result.time < 10);
});

test('a longer map can still end by the regular final knockout, without traversing the whole course', () => {
  const race = createRace('neon', { mode: 'elimination' });
  race.phase = 'racing';
  for (let round = 0; round < 7; round++) {
    const distance = 500 + round * 800;
    race.elapsed = 10 * (round + 1) - .03;
    Object.assign(race.player, { distance, speed: 75, x: 0, altitude: 0, cooldown: 3, collisions: 5 });
    for (const [i, rival] of race.rivals.entries()) Object.assign(rival, { distance: distance - 250 - i * 20, speed: 75 });
    stepRace(race, { throttle: true }, .04);
    assert.equal(race.elimination.eliminated.length, round + 1);
    assert.equal(race.phase, round === 6 ? 'finished' : 'racing');
  }
  assert.equal(race.result.position, 1);
  assert.equal(race.result.success, true);
  assert.equal(crossedFinishLine(race.result), false);
});

test('finite Elimination records do not compete with old streamed-road best times', () => {
  const storage = new Map(), api = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
  const race = createRace('coast', { mode: 'elimination' });
  const legacy = { rulesVersion: 1, mode: 'elimination', rivals: 7, traffic: 'normal', difficulty: 'normal', items: true };
  race.result = { time: 9, position: 1, success: true };
  recordModeRace({ ...race, config: legacy }, api);
  assert.equal(loadModeBest(race.trackId, race.config, api), null);
});

test('on a CourseGraph, normalized rank beats raw odometers and knocked-out rivals vacate runtime slots', () => {
  const grid = ['YOU', 'NOVA', 'ORBIT', 'APEX', 'VEGA', 'PULSE', 'COMET', 'RIFT'];
  const race = createRace('dune-tempest', { mode: 'elimination' }, {}, grid);
  const last = race.course.standings.at(-1).id;
  assert.notEqual(last, 'YOU');
  assert.ok(race.course.cars.has(last));
  race.phase = 'racing'; race.elapsed = 10;
  // Model a longer branch: the trailing driver has a higher odometer reading than everyone.
  race.rivals.find(rival => rival.id === last).distance = 500;
  race.player.distance = -100;
  finishRaceFrame(race, race.player.distance, 1 / 60);
  assert.deepEqual(race.elimination.eliminated, [last]);
  assert.equal(race.rivals.some(rival => rival.id === last), false);
  assert.equal(race.course.cars.has(last), false);
  assert.equal(race.course.standings.some(standing => standing.id === last), false);
  assert.ok(race.course.cars.has('YOU'));
  assert.equal(race.phase, 'racing');
});

test('a knockout before a later crossing in the same frame still takes effect', () => {
  const race = createRace('coast', { mode: 'elimination' });
  race.phase = 'racing'; race.elapsed = 10.06;
  race.player.distance = race.length + 1;
  for (const rival of race.rivals) rival.distance = race.length + 12;
  finishRaceFrame(race, race.length - 4, .08);
  assert.deepEqual(race.elimination.eliminated, ['YOU']);
  assert.equal(race.result.success, false);
  assert.equal(race.result.position, 8);
  assert.equal(crossedFinishLine(race.result), false);
});

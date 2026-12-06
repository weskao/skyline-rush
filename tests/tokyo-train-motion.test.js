import test from 'node:test';
import assert from 'node:assert/strict';
import { stepRace, setLayoutSeed } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { roadObstacles } from '../src/world-tour-scene.js';
import { TOKYO_RAIL, TOKYO_TRAIN, tokyoTrainParts } from '../src/tokyo-layout.ts';
import { movingTokyoTrain, tokyoTrainShift } from '../src/tokyo-train-motion.ts';

// Tokyo's deck train runs on the race clock, not on the player's arrival: where it is at a given race time is the
// same whatever the car does, and its solid parts are where it is drawn (drivable-structures.md).
const DECK = TOKYO_TRAIN.height;
const isTrain = prop => prop.kind === 'train' && prop.bottom === DECK;
const trainAt = race => race.props.filter(isTrain).map(p => [p.from, p.to]);

function fresh(seed = 7) {
  setLayoutSeed(() => seed);
  const race = createRace('tokyo', { mode: 'custom', rivals: 0, traffic: 'off', items: false });
  race.phase = 'racing';
  return race;
}

test('the deck train runs on race time alone and stays on the deck', () => {
  assert.equal(tokyoTrainShift(0), 0, 'parked at its station at the start');
  assert.equal(tokyoTrainShift(Number.NaN), 0);
  let farthest = 0, previous = 0;
  for (let t = 0; t <= 400; t += 1 / 60) {
    const shift = tokyoTrainShift(t), parts = tokyoTrainParts(shift);
    assert.equal(shift, tokyoTrainShift(t), 'one time, one place');
    assert.ok(parts[0].from >= TOKYO_RAIL.from && parts.at(-1).to <= TOKYO_RAIL.to, `on the deck at t=${t.toFixed(2)}`);
    assert.ok(Math.abs(shift - previous) < .5, 'no jump between steps');
    farthest = Math.max(farthest, shift); previous = shift;
  }
  assert.ok(farthest > 200, `the train runs along the deck (${farthest.toFixed(1)} m)`);
});

test('the train is where race time puts it, wherever the car is, in every run with the same seed', () => {
  const runs = [[1000, { throttle: true }], [5000, {}], [1000, { throttle: true }]].map(([distance, input]) => {
    const race = fresh();
    Object.assign(race.player, { distance, x: 6 });
    for (let i = 0; i < 60 * 30; i++) stepRace(race, input, 1 / 60);
    return race;
  });
  const expected = tokyoTrainParts(tokyoTrainShift(runs[0].elapsed)).map(p => [p.from, p.to]);
  assert.notDeepEqual(expected, tokyoTrainParts().map(p => [p.from, p.to]), 'the train has left its station by 30 s');
  for (const race of runs) {
    assert.equal(race.elapsed, runs[0].elapsed);
    assert.deepEqual(trainAt(race), expected);
    assert.ok(race.props.every((p, i) => !i || race.props[i - 1].from <= p.from), 'race.props stay sorted for the look-back');
  }
  assert.ok(roadObstacles('tokyo').filter(isTrain).every((p, i) => p.from === tokyoTrainParts()[i].from), 'the shared obstacle cache is untouched');
});

test('the race copy stays sorted and holds the same props on every step of a whole cycle, both ways', () => {
  const shared = roadObstacles('tokyo'), train = movingTokyoTrain(shared), others = shared.filter(p => !isTrain(p));
  for (let step = 0; step <= 130 * 60; step++) {
    const t = step / 60;
    train.move(t);
    assert.ok(train.props.every((p, i) => !i || train.props[i - 1].from <= p.from), `sorted at t=${t.toFixed(2)}`);
    assert.deepEqual(train.props.filter(isTrain).map(p => p.from), tokyoTrainParts(tokyoTrainShift(t)).map(p => p.from));
  }
  assert.equal(train.props.length, shared.length);
  assert.deepEqual(train.props.filter(p => !isTrain(p)), others, 'every other prop kept, once, in order');
});

test('a car on the deck crashes into the train where it runs, not where it was parked', () => {
  const at = t => { const race = fresh(); race.elapsed = t; stepRace(race, {}, 1 / 60); return race; };
  const far = 37; // waiting at the far end of its run
  const moved = at(far), tail = moved.props.filter(isTrain)[0];
  assert.ok(tail.from > tokyoTrainParts().at(-1).to, 'the whole train has left its parked station');
  const drive = (race, from) => {
    Object.assign(race.player, { distance: from - 30, x: TOKYO_TRAIN.lateral, altitude: DECK, verticalSpeed: 0, speed: 60 });
    for (let i = 0; i < 60 && race.player.distance < from + 8; i++) stepRace(race, { throttle: true }, 1 / 60);
    return race.player;
  };
  assert.equal(drive(moved, tail.from).collisions, 1, 'crash at the running train');
  assert.equal(drive(at(far), tokyoTrainParts()[0].from).collisions, 0, 'its empty station is clear');
});

test('pause holds the train and a restart replays it from the station', () => {
  const race = fresh();
  for (let i = 0; i < 60 * 20; i++) stepRace(race, {}, 1 / 60);
  const before = trainAt(race);
  race.phase = 'paused';
  for (let i = 0; i < 600; i++) stepRace(race, {}, 1 / 60);
  assert.deepEqual(trainAt(race), before, 'paused');
  race.phase = 'racing';
  stepRace(race, {}, 1 / 60);
  assert.deepEqual(trainAt(race), tokyoTrainParts(tokyoTrainShift(race.elapsed)).map(p => [p.from, p.to]));
  assert.deepEqual(trainAt(fresh()), tokyoTrainParts().map(p => [p.from, p.to]), 'a new race starts parked');
});

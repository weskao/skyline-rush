import test from 'node:test';
import assert from 'node:assert/strict';
import { stepRace, setLayoutSeed } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { roadObstacles } from '../src/world-tour-scene.js';
import { TOKYO_TRAIN, tokyoTrainParts } from '../src/tokyo-layout.ts';
import { TOKYO_TRAIN_PASS, movingTokyoTrain, tokyoTrainShift } from '../src/tokyo-train-motion.ts';

// Tokyo's deck train runs on the race clock, not on the player's arrival: where it is at a given race time is the
// same whatever the car does, and its solid parts are where it is drawn (drivable-structures.md). The pass schedule,
// the hit and the carry are in tests/tokyo-train-pass.test.js.
const DECK = TOKYO_TRAIN.height;
const isTrain = prop => prop.kind === 'train' && prop.bottom === DECK;
const trainAt = race => race.props.filter(isTrain).map(p => [p.from, p.to, p.left, p.right]);

function fresh(seed = 7) {
  setLayoutSeed(() => seed);
  const race = createRace('tokyo', { mode: 'custom', rivals: 0, traffic: 'off', items: false });
  race.phase = 'racing';
  return race;
}

test('the train is where race time puts it, wherever the car is, in every run with the same seed', () => {
  const runs = [[1000, { throttle: true }], [5000, {}], [1000, { throttle: true }]].map(([distance, input]) => {
    const race = fresh();
    Object.assign(race.player, { distance, x: 6 });
    for (let i = 0; i < 60 * 30; i++) stepRace(race, input, 1 / 60);
    return race;
  });
  const shift = tokyoTrainShift(7, runs[0].elapsed);
  for (const race of runs) {
    assert.equal(race.elapsed, runs[0].elapsed);
    assert.deepEqual(trainAt(race), trainAt(runs[0]));
    if (!Number.isNaN(shift)) assert.deepEqual(race.props.filter(isTrain).map(p => p.from), tokyoTrainParts(shift).map(p => p.from));
    assert.ok(race.props.every((p, i) => !i || race.props[i - 1].from <= p.from), 'race.props stay sorted for the look-back');
  }
  assert.ok(roadObstacles('tokyo').filter(isTrain).every((p, i) => p.from === tokyoTrainParts()[i].from && p.speed === undefined),
    'the shared obstacle cache is untouched');
});

test('the race copy stays sorted and holds the same props on every step of several passes, both ways', () => {
  // A bridged line's train (tokyo-rail-bridge.ts) crosses the road on race time too: only its lateral span moves.
  const still = p => !isTrain(p) && p.kind !== 'line-train', stations = list => list.filter(p => p.kind === 'line-train').map(p => [p.from, p.to, p.bottom, p.top]);
  const shared = roadObstacles('tokyo'), others = shared.filter(still);
  for (const seed of [7, 99]) {
    const train = movingTokyoTrain(shared, seed), seen = new Set();
    for (let step = 0; step <= 4 * (TOKYO_TRAIN_PASS + 60) * 60; step++) {
      const t = step / 60, shift = tokyoTrainShift(seed, t);
      train.move({ elapsed: t });
      assert.ok(train.props.every((p, i) => !i || train.props[i - 1].from <= p.from), `sorted at t=${t.toFixed(2)}`);
      const parts = train.props.filter(isTrain);
      if (Number.isNaN(shift)) continue;
      assert.deepEqual(parts.map(p => p.from), tokyoTrainParts(shift).map(p => p.from));
      for (const part of parts) if (part.speed) seen.add(Math.sign(part.speed));
    }
    assert.equal(seen.size, 2, `seed ${seed}: both directions run within four passes`);
    assert.equal(train.props.length, shared.length);
    assert.deepEqual(train.props.filter(still), others, 'every other prop kept, once, in order');
    assert.deepEqual(stations(train.props), stations(shared), 'a line train keeps its stations and height');
  }
});

test('pause holds the train and a restart replays it from race time zero', () => {
  const race = fresh();
  for (let i = 0; i < 60 * 20; i++) stepRace(race, {}, 1 / 60);
  const before = trainAt(race);
  race.phase = 'paused';
  for (let i = 0; i < 600; i++) stepRace(race, {}, 1 / 60);
  assert.deepEqual(trainAt(race), before, 'paused');
  const start = trainAt(fresh()), again = fresh();
  assert.deepEqual(trainAt(again), start, 'a new race starts from the same schedule');
  for (let i = 0; i < 60 * 20; i++) stepRace(again, {}, 1 / 60);
  assert.deepEqual(trainAt(again), before, 'and replays it');
});

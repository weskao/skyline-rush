import assert from 'node:assert/strict';
import test from 'node:test';
import { createRace, racePosition } from '../src/game.js';
import { finishRace, finishRecoveryFrame } from '../src/race-finish.js';

test('a stationary finish frame never turns two earlier Neon rivals into a player victory', () => {
  const race = createRace('neon');
  race.phase = 'racing';
  race.elapsed = 125.39;
  race.player.distance = race.length;
  race.rivals[0].finishTime = 121;
  race.rivals[1].finishTime = 124;
  finishRecoveryFrame(race, 1 / 60);
  assert.equal(race.result?.time, 125.39);
  assert.equal(race.result?.position, 3);
  assert.equal(racePosition(race), 3);
});

test('a measured same-frame crossing orders earlier and later rivals without using distance alone', () => {
  const race = createRace('neon');
  race.phase = 'racing';
  race.elapsed = 125;
  race.player.distance = race.length + 2;
  race.rivals[0].finishTime = 124.95;
  race.rivals[1].finishTime = 124.975;
  race.rivals[2].distance = race.length + 30;
  finishRace(race, race.length - 2, .06);
  assert.ok(Math.abs(race.result?.time - 124.97) < 1e-10);
  assert.equal(race.result?.position, 2);
});

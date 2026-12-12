import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { makeVictoryGrade } from '../src/cinematic-victory-grade.ts';

const post = '21-post-race';
const winner = Object.freeze({ result: Object.freeze({ position: 1, success: true, time: 79.68 }), rivals: Object.freeze([{}]) });
const original = [1.02, .97, .94];

test('genuine winners ease into a warm live shot only after the post-race camera starts', () => {
  const tint = new Color(...original), grade = makeVictoryGrade(tint), sample = () => tint.toArray();
  assert.deepEqual(grade(winner, '20-finish-line', 1, sample), original);
  assert.deepEqual(grade(winner, post, 0, sample), original);
  const early = grade(winner, post, .1, sample), settled = grade(winner, post, 1, sample);
  assert.ok(settled[0] > early[0] && early[0] > original[0]);
  assert.ok(settled[2] < early[2] && early[2] < original[2]);
  assert.deepEqual(grade(winner, post, 1, sample), settled, 'holding the last live frame must not accumulate tint');
  assert.deepEqual(sample(), original);
  assert.equal(winner.result.time, 79.68);
});

test('no accent for a solo result, second place, unsuccessful finish, manual path, or missing lens', () => {
  const tint = new Color(...original), sample = () => tint.toArray(), grade = makeVictoryGrade(tint);
  for (const race of [{ ...winner, rivals: [] }, { ...winner, result: { ...winner.result, position: 2 } }, { ...winner, result: { ...winner.result, success: false } }]) {
    assert.deepEqual(grade(race, post, 1, sample), original);
  }
  assert.deepEqual(grade(winner, null, 1, sample), original);
  assert.deepEqual(makeVictoryGrade()(winner, post, 1, sample), original);
});

test('a failed live draw restores the regional tint too', () => {
  const tint = new Color(...original), grade = makeVictoryGrade(tint);
  assert.throws(() => grade(winner, post, 1, () => { throw new Error('draw'); }), /draw/);
  assert.deepEqual(tint.toArray(), original);
});

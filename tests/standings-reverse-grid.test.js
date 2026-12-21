// Heat 2+ of a Cup or multi-heat Sprint lines up in reverse of the overall standings, not just the
// previous heat: one bad heat must never put the series leader on pole. Pure modules only, so this
// runs without the 3D packages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCup, addCupResult, cupStandings, nextCupGrid } from '../src/championship-cup.ts';
import { createSprintSeries, addSprintStage, sprintStandings, nextSprintGrid } from '../src/sprint-series.ts';

const HEATS = [
  ['NOVA', 'YOU', 'ORBIT', 'APEX', 'VEGA', 'PULSE', 'COMET', 'RIFT'],
  ['NOVA', 'ORBIT', 'YOU', 'APEX', 'VEGA', 'PULSE', 'COMET', 'RIFT'],
  ['APEX', 'VEGA', 'PULSE', 'COMET', 'RIFT', 'YOU', 'ORBIT', 'NOVA'], // the leader has one bad heat
];

/** A finished eight-car heat whose drivers cross the line one second apart in `order`. */
function finishedHeat(trackId, order) {
  const time = id => 40 + order.indexOf(id);
  return {
    trackId, phase: 'finished', elapsed: time('YOU'), length: 5000,
    result: { time: time('YOU'), position: order.indexOf('YOU') + 1, score: 300 },
    rivals: order.filter(id => id !== 'YOU').map(name => ({ name, distance: 5000, speed: 60, finishTime: time(name) })),
  };
}

test('Cup heat 4 reverses the points table, so the leader starts last even after a bad heat', () => {
  const tracks = ['coast', 'neon', 'canyon', 'aurora', 'spiral'];
  let cup = createCup(tracks, 'coast', 5);
  HEATS.forEach((order, i) => { cup = addCupResult(cup, finishedHeat(tracks[i], order)); });
  assert.deepEqual(cupStandings(cup).map(row => [row.name, row.points]), [
    ['NOVA', 21], ['APEX', 20], ['YOU', 17], ['ORBIT', 16], ['VEGA', 16], ['PULSE', 12], ['COMET', 9], ['RIFT', 6],
  ]);
  const grid = nextCupGrid(cup);
  assert.deepEqual(grid, ['RIFT', 'COMET', 'PULSE', 'VEGA', 'ORBIT', 'YOU', 'APEX', 'NOVA']);
  assert.notEqual(grid[0], 'NOVA', 'the old last-heat reversal put the points leader on pole');
});

test('Cup heat 2 still mirrors heat 1, and an unstarted Cup has no carried grid', () => {
  const tracks = ['coast', 'neon', 'canyon'];
  const fresh = createCup(tracks, 'coast');
  assert.equal(nextCupGrid(fresh), null);
  const cup = addCupResult(fresh, finishedHeat('coast', HEATS[0]));
  assert.deepEqual(nextCupGrid(cup), [...HEATS[0]].reverse());
});

test('Sprint heat 4 reverses the summed finishing places, ties going to the better latest heat', () => {
  let series = createSprintSeries(5);
  HEATS.forEach((order, i) => { series = addSprintStage(series, finishedHeat(['coast', 'neon', 'canyon'][i], order)); });
  assert.deepEqual(sprintStandings(series), ['APEX', 'NOVA', 'YOU', 'VEGA', 'ORBIT', 'PULSE', 'COMET', 'RIFT']);
  const grid = nextSprintGrid(series);
  assert.deepEqual(grid, ['RIFT', 'COMET', 'PULSE', 'ORBIT', 'VEGA', 'YOU', 'NOVA', 'APEX']);
  assert.notEqual(grid[0], 'NOVA', 'the old last-heat reversal put a front-runner on pole');
});

test('Sprint without a recorded field order keeps the default grid', () => {
  const legacy = addSprintStage(createSprintSeries(2), { phase: 'finished', result: { time: 45, position: 2, score: 200 } });
  assert.equal(sprintStandings(legacy), null);
  assert.equal(nextSprintGrid(legacy), null);
  assert.equal(nextSprintGrid(createSprintSeries(3)), null);
});

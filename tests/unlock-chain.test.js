import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { CIRCUIT_ID } from '../src/circuit-track.ts';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';
import { unlockChain } from '../src/unlock-chain.ts';
import { loadUnlocks } from '../src/history.ts';
import { mergeUnlocks } from '../src/cloud-progress-merge.ts';

const memoryStorage = () => {
  const data = {};
  return { getItem: key => data[key] ?? null, setItem: (key, value) => { data[key] = String(value); } };
};
const podium = track => ({ date: '2026-12-16T00:00:00.000Z', track, position: 3, time: 90 });

test('the top-3 unlock chain is the released catalog; Harbor Circuit and Coming Soon never join', () => {
  assert.deepEqual(unlockChain(), Object.keys(RACE_TRACKS));
  assert.ok(!unlockChain().includes(CIRCUIT_ID));
  for (const id of Object.keys(UPCOMING_TRACKS)) assert.ok(!unlockChain().includes(id), id);
});

test('a top-3 finish unlocks exactly the next chain track, for local saves and cloud merges alike', () => {
  const chain = unlockChain();
  for (const [index, id] of chain.entries()) {
    const unlocked = loadUnlocks(memoryStorage(), [podium(id)]);
    assert.deepEqual(unlocked, chain.slice(0, Math.min(index + 2, chain.length)), id);
    assert.deepEqual(mergeUnlocks(['coast'], unlocked), unlocked, id);
  }
  assert.deepEqual(loadUnlocks(memoryStorage(), [podium(CIRCUIT_ID)]), ['coast']);
});

test('unlock order has one home: no module rebuilds it from RACE_TRACKS', () => {
  for (const file of ['history-classic.ts', 'race-select-ui.ts', 'race-results.ts', 'cloud-progress-merge.ts']) {
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
    assert.ok(source.includes('unlockChain()'), `${file} uses unlockChain()`);
  }
  for (const file of ['history-classic.ts', 'race-select-ui.ts', 'race-results.ts']) {
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
    assert.ok(!source.includes('Object.keys(RACE_TRACKS)'), `${file} has its own track order`);
  }
});

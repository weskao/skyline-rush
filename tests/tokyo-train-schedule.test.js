import test from 'node:test';
import assert from 'node:assert/strict';
import { tokyoRailBridges, tokyoLineTrainCentre } from '../src/tokyo-rail-bridge.ts';

// Tokyo's trains run a little more often (owner, 2026-12-07; first 20–60 s): every bridged line is empty for 15–45 s
// between passes, and neighbouring lines do not run in step. The deck train's gap is in tokyo-train-pass.test.js.
// Position is a pure function of (layoutSeed, race.elapsed), so replays and ghosts see the same trains.
const SEEDS = [1, 7, 42, 99, 2026], DT = .25, HORIZON = 1800;
const lines = tokyoRailBridges();

/** Lengths (s) of every empty stretch that lies between two passes, sampled every DT. */
function gapsOf(isOn) {
  const gaps = []; let run = 0, seen = false;
  for (let t = 0; t < HORIZON; t += DT) {
    if (isOn(t)) { if (seen && run > 0) gaps.push(run); seen = true; run = 0; } else run += DT;
  }
  return gaps;
}

test('every bridged line leaves 15–45 s of empty line between passes', () => {
  assert.ok(lines.length > 10);
  for (const seed of SEEDS) for (const row of lines) {
    const gaps = gapsOf(t => !Number.isNaN(tokyoLineTrainCentre(row, seed, t)));
    if (!gaps.length) continue;
    assert.ok(Math.min(...gaps) >= 15 - DT, `seed ${seed} line ${row.at}: shortest ${Math.min(...gaps)}`);
    assert.ok(Math.max(...gaps) <= 45 + DT, `seed ${seed} line ${row.at}: longest ${Math.max(...gaps)}`);
  }
});

test('passes are spread: no stretch of road with three or more lines goes quiet for long, and most of the time one runs', () => {
  const TIMES = Array.from({ length: HORIZON / 2 }, (_, i) => i * 2);
  let worst = 0, busy = 0, samples = 0;
  for (const seed of SEEDS) for (let from = 0; from <= lines.at(-1).at; from += 100) {
    const near = lines.filter(r => r.at >= from - 50 && r.at <= from + 400);
    if (near.length < 3) continue;
    let run = 0;
    for (const t of TIMES) {
      samples++;
      if (near.some(r => !Number.isNaN(tokyoLineTrainCentre(r, seed, t)))) { busy++; run = 0; } else worst = Math.max(worst, run += 2);
    }
  }
  assert.ok(busy / samples >= .75, `a train is running on ${(100 * busy / samples).toFixed(0)}% of the stretches' time`);
  assert.ok(worst <= 36, `longest quiet stretch ${worst} s`);
});

test('the schedule is a pure function of seed and time, and the seed changes it', () => {
  const row = lines[3], at = t => tokyoLineTrainCentre(row, 7, t);
  const first = Array.from({ length: 400 }, (_, i) => at(i)), again = Array.from({ length: 400 }, (_, i) => at(i));
  assert.deepEqual(first.map(String), again.map(String));
  const other = Array.from({ length: 400 }, (_, i) => String(tokyoLineTrainCentre(row, 8, i)));
  assert.notDeepEqual(first.map(String), other);
});

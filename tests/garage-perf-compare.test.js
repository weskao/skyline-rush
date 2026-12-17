import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { medianRuns, readRuns, compareTable } from '../scripts/garage-perf-compare.mjs';

const run = (profile, longTasks, totalBlockingMs, extra = {}) => ({
  profile, frames: 300, frameP50Ms: 16.7, frameP95Ms: 33.3, longTasks, longTaskTotalMs: 0,
  totalBlockingMs, longestTaskMs: 100, heapAfterMB: 150, heapGrowthMB: 10, ...extra,
});

test('medians are taken per profile across rounds', () => {
  const medians = medianRuns([run('phone', 10, 900), run('phone', 14, 700), run('phone', 12, 800), run('desktop', 0, 0)]);
  assert.equal(medians.phone.rounds, 3);
  assert.equal(medians.phone.longTasks, 12);
  assert.equal(medians.phone.totalBlockingMs, 800);
  assert.equal(medians.desktop.rounds, 1);
});

test('even round counts use the mean of the two middle values', () => {
  assert.equal(medianRuns([run('phone', 12, 0), run('phone', 16, 0)]).phone.longTasks, 14);
});

test('runs are read from every garage-interaction-perf JSON below a folder, rounds in subfolders included', () => {
  const root = mkdtempSync(join(tmpdir(), 'garage-perf-'));
  try {
    mkdirSync(join(root, 'on-1'));
    writeFileSync(join(root, 'on-1', 'garage-interaction-perf-phone-0.json'), JSON.stringify(run('phone', 12, 800)));
    writeFileSync(join(root, 'garage-interaction-perf-desktop-0.json'), JSON.stringify(run('desktop', 0, 0)));
    writeFileSync(join(root, 'unrelated.json'), '{}');
    assert.deepEqual(readRuns(root).map(r => r.profile).sort(), ['desktop', 'phone']);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('the table puts A and B side by side per profile with the B minus A change', () => {
  const table = compareTable({ phone: { ...run('phone', 12, 800), rounds: 4 } },
    { phone: { ...run('phone', 16, 950), rounds: 4 } }, ['queue on', 'queue off']);
  assert.match(table, /\| Profile \| Metric \| queue on \| queue off \| Change \|/);
  assert.match(table, /\| phone \| Long tasks \| 12 \| 16 \| \+4 \|/);
  assert.match(table, /\| phone \| Total blocking \(ms\) \| 800 \| 950 \| \+150 \|/);
  assert.match(table, /\| phone \| Rounds \| 4 \| 4 \| 0 \|/);
});

test('the CLI prints the table for two folders and refuses a folder with no runs', () => {
  const a = mkdtempSync(join(tmpdir(), 'garage-perf-a-')), b = mkdtempSync(join(tmpdir(), 'garage-perf-b-'));
  try {
    writeFileSync(join(a, 'garage-interaction-perf-phone-0.json'), JSON.stringify(run('phone', 12, 800)));
    writeFileSync(join(b, 'garage-interaction-perf-phone-0.json'), JSON.stringify(run('phone', 16, 950)));
    const out = execFileSync(process.execPath, ['scripts/garage-perf-compare.mjs', a, b], { encoding: 'utf8' });
    assert.match(out, /\| phone \| Long tasks \| 12 \| 16 \| \+4 \|/);
    const empty = mkdtempSync(join(tmpdir(), 'garage-perf-empty-'));
    assert.throws(() => execFileSync(process.execPath, ['scripts/garage-perf-compare.mjs', a, empty], { stdio: 'pipe' }));
    rmSync(empty, { recursive: true, force: true });
  } finally { rmSync(a, { recursive: true, force: true }); rmSync(b, { recursive: true, force: true }); }
});

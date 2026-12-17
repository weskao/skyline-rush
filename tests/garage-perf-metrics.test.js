import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percentile, summarizeGaragePerf } from './helpers/garage-perf-metrics.js';

test('percentile picks the nearest-rank value and is 0 for no samples', () => {
  assert.equal(percentile([], 0.95), 0);
  assert.equal(percentile([30, 10, 20, 40], 0.5), 20);
  assert.equal(percentile([16.7, 16.7, 16.7, 50], 0.95), 50);
});

test('total blocking time counts only the part of each long task past 50 ms; the longest task is kept', () => {
  const summary = summarizeGaragePerf({
    frames: [16.7, 16.7, 33.3],
    longTasks: [{ startTime: 10, duration: 120 }, { startTime: 200, duration: 55 }, { startTime: 400, duration: 50 }],
    steps: [], end: 500,
  });
  assert.equal(summary.longTasks, 3);
  assert.equal(summary.longTaskTotalMs, 225);
  assert.equal(summary.totalBlockingMs, 75);
  assert.equal(summary.longestTaskMs, 120);
  assert.equal(summary.frames, 3);
  assert.equal(summary.frameP50Ms, 16.7);
  assert.equal(summary.frameP95Ms, 33.3);
});

test('each long task is charged to the step that was running when it started', () => {
  const summary = summarizeGaragePerf({
    frames: [],
    longTasks: [
      { startTime: 5, duration: 60 },
      { startTime: 150, duration: 200 },
      { startTime: 160, duration: 80 },
      { startTime: 950, duration: 70 },
    ],
    steps: [{ name: 'cars', at: 0 }, { name: 'effects', at: 100 }, { name: 'store-scroll-1', at: 900 }],
    end: 1200,
  });
  assert.deepEqual(summary.steps, [
    { name: 'cars', longTasks: 1, totalBlockingMs: 10, longestTaskMs: 60 },
    { name: 'effects', longTasks: 2, totalBlockingMs: 180, longestTaskMs: 200 },
    { name: 'store-scroll-1', longTasks: 1, totalBlockingMs: 20, longestTaskMs: 70 },
  ]);
});

test('long tasks before the first step or after the end are left out of the steps', () => {
  const summary = summarizeGaragePerf({
    frames: [],
    longTasks: [{ startTime: 1300, duration: 90 }],
    steps: [{ name: 'cars', at: 0 }],
    end: 1200,
  });
  assert.deepEqual(summary.steps, [{ name: 'cars', longTasks: 0, totalBlockingMs: 0, longestTaskMs: 0 }]);
});

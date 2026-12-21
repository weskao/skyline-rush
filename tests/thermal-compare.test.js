import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns, renderTable, replayWorkloadMatches } from '../scripts/thermal-compare.mjs';

const config = { targetWidth: 1170, targetHeight: 2532, targetFps: 60 };
const record = (cpu, calls, cfg = config, mixed = false) => ({ scenario: 'racing', track: 'coast', seed: 12345, camera: 'default-drive-fixed-step',
  input: { throttle: true, boost: true, steer: 0 }, requestedFrames: 180, drawnCount: 180,
  startDistance: 20, endDistance: 150, endPhase: 'racing', diagnostics: { gpuStatus: 'unsupported', current: 'racing/coast', reports: { 'racing/coast': {
  mixedConfig: mixed, config: cfg, load: { drawCalls: calls, triangles: 1000 },
  metrics: { cpuSimulationMs: { count: 180, p50: cpu, p95: cpu * 2 }, cpuRenderSubmissionMs: { count: 180, p50: 3, p95: 4 }, frameIntervalMs: { count: 179, p50: 16.7, p95: 17 } } } } } });
const run = (rec, extra = {}) => ({ harness: 'fixed-step-scene-probe', frames: 180, width: 390, height: 844, dpr: 3, source: 'unclassified-browser-webgl', records: [rec], ...extra });

test('compares matched scenarios and renders a delta', () => {
  const result = compareRuns(run(record(2, 100)), run(record(1, 80)));
  const cpu = result.rows.find(r => r.metric === 'cpuSimulationMs');
  assert.deepEqual([cpu.before, cpu.after], [2, 1]);
  assert.match(renderTable(result), /cpuSimulationMs \| 2 \| 1 \| -50\.0%/);
});
test('refuses unequal harness settings and skips mixed or unequal render config', () => {
  assert.throws(() => compareRuns(run(record(2, 1)), run(record(2, 1), { dpr: 2 })), /dpr/);
  for (const after of [record(1, 1, { ...config, targetFps: 30 }), record(1, 1, config, true)]) {
    const result = compareRuns(run(record(2, 1)), run(after));
    assert.equal(result.rows.length, 0); assert.equal(result.skipped.length, 1);
  }
});

const data = r => r.diagnostics.reports['racing/coast'];
for (const [name, mutate] of Object.entries({
  seed: r => { r.seed = 99; },
  input: r => { r.input.steer = .5; },
  camera: r => { r.camera = 'orbit'; },
  startDistance: r => { r.startDistance = 25; },
  endDistance: r => { r.endDistance = 151; },
  endPhase: r => { r.endPhase = 'finished'; },
  frames: r => { r.requestedFrames = 32; },
  draws: r => { r.drawnCount = 0; },
  missingCamera: r => { delete r.camera; },
  invalidCounter: r => { data(r).load.drawCalls = null; },
  invalidTiming: r => { data(r).metrics.cpuSimulationMs.p95 = null; },
  frameIntervalSource: r => { r.frameIntervalSource = 'fixed-step-drawn-frame-raf'; },
  cpuTimingSource: r => { r.cpuTimingSource = 'fixed-step-simulation-window'; },
})) test('refuses unmatched or invalid probe evidence: ' + name, () => {
  const before = record(2, 100), after = record(1, 80);
  mutate(after);
  const result = compareRuns(run(before), run(after));
  assert.equal(result.rows.length, 0);
  assert.equal(result.skipped.length, 1);
});

test('GPU time is included only when both reports have available valid samples', () => {
  const before = record(2, 100), after = record(1, 80);
  for (const r of [before, after]) data(r).metrics.gpuFrameMs = { count: 2, p50: 3, p95: 4 };
  const hasGpu = () => compareRuns(run(before), run(after)).rows.some(row => row.metric === 'gpuFrameMs');
  assert.equal(hasGpu(), false);
  before.diagnostics.gpuStatus = after.diagnostics.gpuStatus = 'available';
  assert.equal(hasGpu(), true);
  data(after).metrics.gpuFrameMs.p95 = null;
  assert.equal(hasGpu(), false);
});

test('replay timing matches require presented frames, renderer workload and render configuration', () => {
  const replay = (calls = 275, triangles = 109909) => ({ ticks: 180, draws: 180,
    diagnostics: { reports: { 'racing/coast': { mixedConfig: false, config,
      load: { drawCalls: calls, triangles } } } } });
  assert.equal(replayWorkloadMatches(replay(), replay()), true);
  assert.equal(replayWorkloadMatches(replay(), replay(279)), false);
  assert.equal(replayWorkloadMatches(replay(), replay(275, 110000)), false);
  assert.equal(replayWorkloadMatches(replay(), replay(null, null)), false);
  assert.equal(replayWorkloadMatches(replay(), { ...replay(), draws: 179 }), false);
  const mixed = replay(); mixed.diagnostics.reports['racing/coast'].mixedConfig = true;
  assert.equal(replayWorkloadMatches(replay(), mixed), false);
  const different = replay(); different.diagnostics.reports['racing/coast'].config = { ...config, targetFps: 30 };
  assert.equal(replayWorkloadMatches(replay(), different), false);
});

test('reports measured frame rate, renderer resources and CPU p99 in matched runs', () => {
  const before = record(2, 100), after = record(1, 80);
  for (const r of [before, after]) {
    Object.assign(data(r).load, { textures: 9, shaderPrograms: 4, geometries: 7 });
    data(r).metrics.cpuSimulationMs.p99 = 6;
    data(r).actualFps = 42;
  }
  const result = compareRuns(run(before), run(after));
  for (const [metric, value] of Object.entries({ actualFps: 42, textures: 9, shaderPrograms: 4, geometries: 7 })) {
    assert.equal(result.rows.find(r => r.metric === metric)?.before, value);
  }
  assert.equal(result.rows.find(r => r.metric === 'cpuSimulationMs')?.after99, 6);
  assert.match(renderTable(result), /After p99/);
});

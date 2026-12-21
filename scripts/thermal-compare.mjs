// Before/After table from two scripts/thermal-baseline.mjs JSON files (same harness, matrix and settings).
// Usage: node scripts/thermal-compare.mjs <before.json> <after.json>
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { validateThermalRecord } from './thermal-report.mjs';

const METRICS = ['frameIntervalMs', 'cpuSimulationMs', 'cpuRenderSubmissionMs', 'gpuFrameMs'];
const SETTINGS = ['harness', 'frames', 'width', 'height', 'dpr', 'source'];
const PATH_FIELDS = ['seed', 'camera', 'requestedFrames', 'drawnCount', 'startDistance', 'endDistance', 'endPhase', 'cpuTimingSource', 'frameIntervalSource'];
const validMetric = m => Number.isInteger(m?.count) && m.count > 0 && Number.isFinite(m.p50) && m.p50 >= 0 && Number.isFinite(m.p95) && m.p95 >= m.p50;
const sameInput = (a, b) => a && b && ['throttle', 'boost'].every(k => typeof a[k] === 'boolean' && a[k] === b[k]) &&
  Number.isFinite(a.steer) && a.steer === b.steer && JSON.stringify(a) === JSON.stringify(b);
const key = r => `${r.scenario}/${r.track}`;
// Showcase records are reported under home/<id>, so use the record's own current key.
const report = r => r.diagnostics?.reports?.[r.diagnostics.current];

function validRecord(r, frames) {
  if (!r || typeof r.camera !== 'string' || !r.camera || !sameInput(r.input, r.input)) return false;
  try { validateThermalRecord(r, { id: r.track, phase: r.scenario }, frames); }
  catch { return false; }
  const data = report(r);
  return METRICS.slice(0, 3).every(metric => validMetric(data.metrics[metric])) &&
    ['drawCalls', 'triangles'].every(name => Number.isInteger(data.load[name]) && data.load[name] > 0);
}

/** Rows only for scenarios present and valid in both runs; a settings mismatch rejects the whole comparison. */
export function compareRuns(before, after) {
  const mismatch = SETTINGS.filter(name => before[name] !== after[name]);
  if (mismatch.length) throw Error('Runs are not comparable, differing: ' + mismatch.join(', '));
  const skipped = [], rows = [];
  const later = new Map(after.records.map(r => [key(r), r]));
  for (const a of before.records) {
    const b = later.get(key(a)), ra = report(a), rb = b && report(b);
    if (!validRecord(a, before.frames) || !validRecord(b, after.frames)) { skipped.push(key(a) + ' (missing or invalid evidence)'); continue; }
    if (PATH_FIELDS.some(name => a[name] !== b[name]) || !sameInput(a.input, b.input)) { skipped.push(key(a) + ' (simulation/camera differs)'); continue; }
    if (JSON.stringify(ra.config) !== JSON.stringify(rb.config)) { skipped.push(key(a) + ' (config differs)'); continue; }
    for (const metric of METRICS) {
      const x = ra.metrics[metric], y = rb.metrics[metric];
      if (metric === 'gpuFrameMs' && (a.diagnostics.gpuStatus !== 'available' || b.diagnostics.gpuStatus !== 'available')) continue;
      if (validMetric(x) && validMetric(y)) rows.push({ scenario: key(a), metric, before: x.p50, after: y.p50, before95: x.p95, after95: y.p95, before99: x.p99, after99: y.p99 });
    }
    if (Number.isFinite(ra.actualFps) && Number.isFinite(rb.actualFps)) {
      rows.push({ scenario: key(a), metric: 'actualFps', before: ra.actualFps, after: rb.actualFps });
    }
    for (const metric of ['drawCalls', 'triangles', 'geometries', 'textures', 'shaderPrograms']) {
      if (Number.isInteger(ra.load[metric]) && Number.isInteger(rb.load[metric])) {
        rows.push({ scenario: key(a), metric, before: ra.load[metric], after: rb.load[metric] });
      }
    }
  }
  return { rows, skipped };
}

// Replay draws counts presented frames, not renderer draw calls. Require the same terminal workload before comparing timings.
export function replayWorkloadMatches(before, after) {
  const a = before?.diagnostics?.reports?.['racing/coast'], b = after?.diagnostics?.reports?.['racing/coast'];
  return Boolean(a && b && before.ticks === after.ticks && before.ticks === 180 &&
    before.draws === before.ticks && after.draws === after.ticks &&
    a.mixedConfig === false && b.mixedConfig === false &&
    a.config && b.config && JSON.stringify(a.config) === JSON.stringify(b.config) &&
    ['drawCalls', 'triangles'].every(key => Number.isInteger(a.load?.[key]) && a.load[key] > 0 && a.load[key] === b.load?.[key]));
}

export function renderTable({ rows, skipped }) {
  const f = n => (n === undefined ? '' : Number(n.toFixed(2)));
  const delta = r => (r.before ? ((r.after - r.before) / r.before * 100).toFixed(1) + '%' : 'n/a');
  return ['| Scenario | Metric | Before (p50) | After (p50) | Delta | Before p95 | After p95 | Before p99 | After p99 |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map(r => `| ${r.scenario} | ${r.metric} | ${f(r.before)} | ${f(r.after)} | ${delta(r)} | ${f(r.before95)} | ${f(r.after95)} | ${f(r.before99)} | ${f(r.after99)} |`),
    ...(skipped.length ? ['', 'Skipped (missing, invalid or unequal evidence): ' + skipped.join(', ')] : [])].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [a, b] = process.argv.slice(2).map(p => JSON.parse(readFileSync(p, 'utf8')));
  if (!a || !b) { console.error('Usage: node scripts/thermal-compare.mjs <before.json> <after.json>'); process.exit(2); }
  console.log(renderTable(compareRuns(a, b)));
}

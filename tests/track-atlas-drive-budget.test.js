import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { summariseAtlasDriveBudget } from '../scripts/atlas-drive-budget.mjs';

test('route render counters measure peak locations and nearest-rank percentiles without altering samples',()=>{
  const rows=Array.from({length:20},(_,i)=>({metres:i*80,drawCalls:100+(20-i),
    triangles:20000+i*100,textures:30,geometries:430+i}));
  const before=structuredClone(rows);
  const stats=summariseAtlasDriveBudget(rows);
  assert.deepEqual(rows,before);
  assert.equal(stats.sampled,20);
  assert.deepEqual(stats.drawCalls,{p50:110,p95:119,peak:120,peakMetres:0});
  assert.deepEqual(stats.triangles,{p50:20900,p95:21800,peak:21900,peakMetres:1520});
  assert.equal(stats.geometries.peakMetres,1520);
  assert.throws(()=>summariseAtlasDriveBudget([]),/empty/);
  assert.throws(()=>summariseAtlasDriveBudget([{...rows[0],drawCalls:0}]),/invalid/);
});
test('optional route counters require a full physics replay instead of a single posed shot',()=>{
  const out=spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs','aurora'],{
    encoding:'utf8',env:{...process.env,ATLAS_DRIVE_BUDGET:'1',ATLAS_FIXED_M:'200'},
  });
  assert.notEqual(out.status,0);
  assert.match(out.stderr,/Drive budget requires a full replay/);
});

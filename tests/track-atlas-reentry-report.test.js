import assert from 'node:assert/strict';
import test from 'node:test';
import { atlasReentryVisits, finishAtlasReentry } from '../scripts/atlas-reentry-report.mjs';

test('Atlas performance re-entry cycles use one ordered sequence and repeat each track three times', () => {
  const route = ['monsoon-ruins','volcanic-crown','stormline-megacity','taipei'];
  const visits = atlasReentryVisits(route);
  assert.equal(visits.length,route.length*3);
  for (let round=0;round<3;round++) {
    assert.deepEqual(visits.filter(v=>v.round===round).map(v=>v.id),route);
  }
  assert.throws(()=>atlasReentryVisits(['taipei']),/two different tracks/);
  assert.throws(()=>atlasReentryVisits(['taipei','taipei']),/two different tracks/);
});

test('Atlas re-entry reports compare the two warm rounds, not initial uploads or frame timings', () => {
  const rows = atlasReentryVisits(['taipei','alpine']).map(({id,round})=>({id,round,
    quality:'high',metres:id==='taipei'?700:900, mounted:true,inFrustum:true,glError:0,
    load:{drawCalls:18,geometries:45+round*2,textures:round===0?8:9}}));
  const report=finishAtlasReentry(rows);
  assert.deepEqual(report.map(row=>[row.id,row.geometryDelta,row.textureDelta]),[
    ['taipei',2,0],['alpine',2,0],
  ]);
  rows.at(-1).metres++;
  assert.equal(finishAtlasReentry(rows).at(-1).geometryDelta,null,'mismatched positions do not give comparable counters');
  assert.throws(()=>finishAtlasReentry(rows.slice(0,-1)),/incomplete re-entry/);
});

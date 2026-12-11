import assert from 'node:assert/strict';
import test from 'node:test';
import { atlasReentryVisits, finishAtlasReentry } from '../scripts/atlas-reentry-report.mjs';

const rowsFor=quality=>atlasReentryVisits(['canyon','coastal']).map(visit=>({
  ...visit,quality,metres:35,mounted:quality!=='low',inFrustum:quality!=='low',glError:0,
  load:{drawCalls:15,geometries:25,textures:8},
}));

test('Atlas Low compares resident resources without requiring a visible detail module',()=>{
  const rows=rowsFor('low');
  assert.deepEqual(finishAtlasReentry(rows).map(row=>[row.geometryDelta,row.textureDelta]),[[0,0],[0,0]]);
  rows.at(-1).mounted=true;
  assert.equal(finishAtlasReentry(rows).at(-1).textureDelta,null);
});

test('Atlas re-entry refuses invalid or mismatched gameplay draws',()=>{
  const rows=rowsFor('high');
  rows.at(-1).load.drawCalls=0;
  assert.equal(finishAtlasReentry(rows).at(-1).geometryDelta,null);
  rows.at(-1).load.drawCalls=15;
  rows.at(-1).load.textures=undefined;
  assert.equal(finishAtlasReentry(rows).at(-1).textureDelta,null);
});

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('browser route sampling rejects offsets outside a drivable lane',()=>{
  const root=new URL('..',import.meta.url);
  for(const offset of ['9.5','-9.5','NaN']){
    const child=spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs','canyon'],
      {cwd:root,encoding:'utf8',env:{...process.env,ATLAS_SWEEP_M:'100',ATLAS_SWEEP_LANE_M:offset}});
    assert.equal(child.status,1);
    assert.match(child.stderr,/Invalid atlas lane offset/);
  }
  const fixture=readFileSync(new URL('./fixtures/track-atlas-run.html',import.meta.url),'utf8');
  assert.match(fixture,/x:lane,speed:25/,'fixture must set the player offset, not only relabel the report');
  assert.match(fixture,/poseAt\(s,altitude,branch,lane\)/);
});

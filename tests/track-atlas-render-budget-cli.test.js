import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

test('atlas budget snapshots reject conflicting spatial sweeps and race replays before starting Chromium',()=>{
  for(const conflicting of [{ATLAS_SWEEP_M:'125',ATLAS_SWEEP_ONLY:'1'},{ATLAS_CANYON_FULL_DRIVE:'1'}]){
    const result=spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs','canyon'],{
      env:{...process.env,ATLAS_RENDER_BUDGET:'1',ATLAS_CHROMIUM:'/atlas-intentionally-not-installed',...conflicting},
      encoding:'utf8',timeout:10000,
    });
    assert.equal(result.status,1);
    assert.match(result.stderr,/Render-budget snapshots cannot be combined with a sweep or replay/);
  }
});

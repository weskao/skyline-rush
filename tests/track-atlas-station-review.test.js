import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import test from 'node:test';

const probe=env=>spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs','canyon'],{
  encoding:'utf8',timeout:10000,env:{...process.env,...env},
});

test('station solo rejects incompatible modes before loading Chromium or starting a replay',()=>{
  for(const extra of [{ATLAS_CANYON_FULL_DRIVE:'1'},{ATLAS_FIXED_M:'3620'},{ATLAS_RENDER_BUDGET:'1'}]){
    const result=probe({ATLAS_STATION_SOLO:'1',...extra});
    assert.ifError(result.error);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/Station solo is only for the four reference station captures/);
  }
});

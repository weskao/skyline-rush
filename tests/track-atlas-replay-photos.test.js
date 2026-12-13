import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import test from 'node:test';

const run=env=>spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs','canyon'],{
  encoding:'utf8',timeout:10000,env:{...process.env,...env},
});

test('replay photos require their own metre list, a full physics drive, and an output folder',()=>{
  for(const [options,error] of [
    [{ATLAS_DRIVE_PHOTO_M:'a'},/ATLAS_DRIVE_PHOTO_M requires/],
    [{ATLAS_DRIVE_PHOTO_M:'3520',ATLAS_CAPTURE_DIR:'.' },/Replay photos require a full drive and ATLAS_CAPTURE_DIR/],
    [{ATLAS_DRIVE_PHOTO_M:'3520',ATLAS_CANYON_FULL_DRIVE:'1'},/Replay photos require a full drive and ATLAS_CAPTURE_DIR/],
  ]){
    const p=run(options);
    assert.ifError(p.error);
    assert.notEqual(p.status,0);
    assert.match(p.stderr,error);
  }
});

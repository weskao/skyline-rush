import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { parseAtlasFixedMetres } from '../scripts/atlas-fixed-poses.mjs';

test('fixed visual review accepts explicit decimal metre positions in order',()=>{
  assert.deepEqual(parseAtlasFixedMetres(undefined),[]);
  assert.deepEqual(parseAtlasFixedMetres('90, 3400.5,8400'),[90,3400.5,8400]);
  for (const invalid of ['','1,,2','-5','NaN','5e3','55m','30000','2,2']) {
    assert.throws(()=>parseAtlasFixedMetres(invalid),/ATLAS_FIXED_M/);
  }
});

test('fixed views refuse to masquerade as physics replays',()=>{
  const result=spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs','cosmic'],{
    encoding:'utf8',timeout:10000,
    env:{...process.env,ATLAS_FIXED_M:'90',ATLAS_TOUR_DRIVE:'cosmic'},
  });
  assert.ifError(result.error);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Fixed visual poses cannot be combined/);
});

test('fixed poses accept only the real chase or cockpit camera and reject other camera modes early',()=>{
  const probe=(extras)=>spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs','canyon'],{
    encoding:'utf8',timeout:10000,env:{...process.env,...extras},
  });
  const unknown=probe({ATLAS_FIXED_CAMERA:'cinematic',ATLAS_FIXED_M:'3720'});
  assert.ifError(unknown.error);
  assert.match(unknown.stderr,/ATLAS_FIXED_CAMERA must be chase or cockpit/);
  const notFixed=probe({ATLAS_FIXED_CAMERA:'cockpit',ATLAS_CANYON_FULL_DRIVE:'1'});
  assert.ifError(notFixed.error);
  assert.match(notFixed.stderr,/The cockpit camera requires fixed visual poses/);
});

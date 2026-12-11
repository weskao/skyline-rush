import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';

function invalidPose(id,options,pattern) {
  const result=spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs',id],{
    encoding:'utf8',timeout:15000,
    env:{...process.env,ATLAS_CHROMIUM:'/tmp/not-an-atlas-browser',...options},
  });
  assert.ifError(result.error);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,pattern);
}

test('a fixed visual probe refuses to silently label the finish line as later metres',()=>{
  invalidPose('cosmic',{ATLAS_FIXED_M:'9960,10250'},/past the course finish; opt in to a fixed runout review/);
});

test('fixed runout review requires a supported chase-only visual scenario with at least one post-finish pose',()=>{
  for(const [id,options,pattern] of [
    ['cosmic',{ATLAS_FIXED_M:'10250',ATLAS_FIXED_RUNOUT:'true'},/ATLAS_FIXED_RUNOUT accepts only 1/],
    ['cosmic',{ATLAS_FIXED_RUNOUT:'1'},/Runout review requires fixed chase poses on a supported World Tour track/],
    ['cosmic',{ATLAS_FIXED_M:'10250',ATLAS_FIXED_RUNOUT:'1',ATLAS_FIXED_CAMERA:'cockpit'},/Runout review requires fixed chase poses on a supported World Tour track/],
    ['monsoon-ruins',{ATLAS_FIXED_M:'12700',ATLAS_FIXED_RUNOUT:'1'},/Runout review requires fixed chase poses on a supported World Tour track/],
    ['cosmic',{ATLAS_FIXED_M:'9960',ATLAS_FIXED_RUNOUT:'1'},/Runout review needs at least one post-finish pose and permits at most 400 m/],
    ['cosmic',{ATLAS_FIXED_M:'10401',ATLAS_FIXED_RUNOUT:'1'},/Runout review needs at least one post-finish pose and permits at most 400 m/],
  ]) invalidPose(id,options,pattern);
});

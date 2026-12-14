import assert from 'node:assert/strict';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {atlasClassicRunoutExpectedOffset,supportsAtlasFixedRunout} from '../scripts/atlas-fixed-poses.mjs';

test('Coastal Highway runout is anchored to its actual finish instead of the car origin', ()=>{
  assert.equal(supportsAtlasFixedRunout('coast'),true);
  for(const m of [30,95,180]){
    const relative=atlasClassicRunoutExpectedOffset('coast',5000+m,0,0);
    assert.ok(relative,'a re-centred racing camera must not validate the car at origin');
    assert.ok(relative.every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(relative[0],relative[2])-m)<.25);
  }
  assert.equal(supportsAtlasFixedRunout('harbor-circuit'),false,'the loop has no independent runout');
});

test('the CLI admits Coast only for explicit fixed runout and still enforces the cap',()=>{
  const root=new URL('..',import.meta.url);
  const launch=(params={})=>spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs','coast'],{
    cwd:root,encoding:'utf8',env:{...process.env,...params},
  });
  assert.match(launch().stderr,/Unknown atlas track/);
  const beyond=launch({ATLAS_FIXED_M:'5030,5401',ATLAS_FIXED_RUNOUT:'1'});
  assert.equal(beyond.status,1);
  assert.match(beyond.stderr,/permits at most 400 m/);
});

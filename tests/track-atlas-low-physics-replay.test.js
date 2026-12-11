import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';

test('Low is allowed for a physics replay and still rejected for the High-only four-station review',()=>{
  const run=extras=>spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs','cosmic'],{
    encoding:'utf8',timeout:30000,env:{...process.env,ATLAS_QUALITY:'low',
      ATLAS_CHROMIUM:'/atlas-intentionally-not-installed',...extras},
  });
  const accepted=run({ATLAS_TOUR_DRIVE:'cosmic',ATLAS_DRIVE_BUDGET:'1'});
  assert.ifError(accepted.error);
  assert.equal(accepted.status,1);
  assert.match(accepted.stderr,/browserType\.launch:.*executable/si,'valid options reach only the deliberately unavailable browser');
  const rejected=run({});
  assert.ifError(rejected.error);
  assert.equal(rejected.status,1);
  assert.match(rejected.stderr,/Invalid atlas browser scenario/);
});

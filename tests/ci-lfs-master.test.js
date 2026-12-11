import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('CI hydrates the Riftfin manifest master before testing, not the large design source', () => {
  const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const unitJob = workflow.split('\n  unit-tests:\n')[1].split('\n  browser-tests:\n')[0];
  const pull = 'git lfs pull --include="assets-src/cars/riftfin-t2/riftfin-t2.blend" --exclude=""';
  const checkoutIndex = unitJob.indexOf('uses: actions/checkout@v4');
  const installIndex = unitJob.indexOf('git lfs install --local --skip-repo');
  const pullIndex = unitJob.indexOf(pull);
  const testIndex = unitJob.indexOf('- run: pnpm test');
  assert.ok(checkoutIndex >= 0 && checkoutIndex < installIndex && installIndex < pullIndex && pullIndex < testIndex);
  assert.doesNotMatch(unitJob, /\blfs:\s*true\b/, 'Do not hydrate the 183 MB design reference');
});

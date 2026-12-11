import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('atlas replay measures the presented race frame before optional photo depth passes',()=>{
  const file=readFileSync(new URL('./fixtures/track-atlas-run.html',import.meta.url),'utf8');
  const replay=file.slice(file.indexOf('window.atlasDriveClassic='));
  const lastFrame=replay.indexOf('presented=world.render(');
  const budget=replay.indexOf('...world.inspectRenderLoad()');
  const depth=replay.indexOf('measurePresentedAvatarCoverage(');
  assert.ok(lastFrame>=0 && budget>lastFrame && depth>budget,
    'sampling after a photo mask includes its extra diagnostic draws');
  assert.match(replay.slice(lastFrame,budget),/if\(probeDue&&driveBudget[)]/);
});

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

test('asynchronous replay asset warmups cannot advance the car wheels or scene clock',()=>{
  const file=readFileSync(new URL('./fixtures/track-atlas-run.html',import.meta.url),'utf8');
  const wait=file.slice(file.indexOf('async function waitForAtlasFrame('),file.indexOf('function poseAt('));
  const depth=file.slice(file.indexOf('window.atlasCoverageSelfCheck='),file.indexOf('window.atlasSweep='));
  const full=file.slice(file.indexOf('window.atlasDriveClassic='),file.indexOf('const gap=race.sections.find',file.indexOf('window.atlasDriveClassic=')));
  assert.match(wait,/waitForAtlasFrame\(dt\s*=\s*1\/60\)/);
  assert.match(wait,/world.render\(race,dt,2,\{throttle:true\}\)/);
  assert.match(depth,/await waitForAtlasFrame\(0\)/);
  assert.match(full,/world.render\(race,0,2,\{throttle:true\}\)/);
  assert.match(full,/await waitForAtlasFrame\(full\?0:1\/60\)/);
});

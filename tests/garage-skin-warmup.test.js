import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('garage scene compiles its shared cosmetic materials before the first settled Studio frame', () => {
  const source = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  const warmup = source.indexOf('warmupShaders(renderer, stage.scene, camera, composer.readBuffer)');
  const start = source.indexOf('const stage = garageStage, drawStudio');
  const visibleDraw = source.indexOf('return drawFrame(', start);
  assert.ok(start >= 0 && start < warmup && warmup < visibleDraw, 'compile the shared Studio renderer before its settled car is submitted');
  assert.match(source.slice(start, warmup), /if \(garageWarmupPending && !opening && !modelPending\) \{ garageWarmupPending = false;/,
    'leave warm-up armed while the real car loads so its procedural replacement can stay visible');
  assert.match(source.slice(warmup, visibleDraw), /if \(!opening && !snapshot && !modelPending\) garagePaintWarmup\.prepare\(/,
    'defer paint preparation until the real car is available');
});

test('cosmetic selection cannot rebuild GPU resources or alter race simulation data', () => {
  const source = readFileSync(new URL('../src/aero-vfx.js', import.meta.url), 'utf8');
  assert.match(source, /setSkins\(ids\)/);
  assert.match(source, /skinTint\.value\.fromArray/);
  const setter = source.slice(source.indexOf('setSkins(ids)'), source.indexOf('group: local'));
  assert.doesNotMatch(setter, /new THREE\.|\.geometry\s*=|\.player\s*=|\.speed\s*=/);
  // The rear exhaust moved to src/sprint-plume.ts: its skin setter obeys the same rule.
  const plume = readFileSync(new URL('../src/sprint-plume.ts', import.meta.url), 'utf8');
  assert.match(source, /plume\.setSkin\(/);
  const plumeSetter = plume.slice(plume.indexOf('setSkin('), plume.indexOf('update(frame'));
  assert.match(plumeSetter, /skinTint!?\.value\.fromArray/);
  assert.doesNotMatch(plumeSetter, /new THREE\.|\.geometry\s*=/);
});

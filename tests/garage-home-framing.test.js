import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGaragePreviewInspection } from '../src/garage-preview-inspection.ts';

const read = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');

// Trap (2026-11-21, 0.33.0 CI): `data-car-in-frame` was measured against `smoothLook`, which only the classic
// Home path updates. On a Coming Soon track it held a stale target, so the marker flipped with timing and hid a
// car clipped at the Garage edge. .claude/rules/garage-home-framing.md
test('Garage Home bounds are read from the camera that draws the frame, not from the classic smoothLook', () => {
  const line = read('world.js').split('\n').find(l => l.includes('inspectGarageStudio()'));
  assert.ok(line, 'inspectGarageStudio exists');
  assert.doesNotMatch(line, /smoothLook/);
  assert.match(line, /camera\.getWorldDirection/);
});

// Trap (2026-11-22): the marker projected the classic `player` group, which a Coming Soon track never draws
// (its car is the stage's own), so a car 2.4 m off to the side made stormline Rear read "out of frame" on an idle
// runner. The Garage must measure the car the stage draws.
test('Garage Home bounds measure the Coming Soon stage car, not the classic player', () => {
  const line = read('world.js').split('\n').find(l => l.includes('inspectGarageStudio()'));
  assert.match(line, /projectedCarBounds\([^;]*upcomingStage\.modelHost/);
  const bounds = read('car-bounds.ts');
  assert.match(bounds, /host\?: \{ car: THREE\.Object3D; keep: THREE\.Object3D \}/);
  assert.match(bounds, /const car = host\?\.car \?\? player/);
});

test('a Coming Soon Garage preview centres the car instead of leaving room for the Home panel', () => {
  const src = read('upcoming-showcase.ts');
  assert.match(src, /const centred = portrait \|\| !!garageSkins/);
  assert.match(src, /showcaseCameraPose\(stage\.id, settings\.view, calm \? 0 : time, centred\)/);
});

test('the Garage re-samples the car bounds when the showcase view changes', t => {
  assert.match(read('garage-ui.ts'), /attributeFilter: \['data-view'\]/);
  assert.match(read('garage-ui.ts'), /previewInspection\.invalidate\(\)/);
  const callbacks = new Map();
  let id = 0, sampled = 0;
  const originalFrame = globalThis.requestAnimationFrame, originalCancel = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = callback => { callbacks.set(++id, callback); return id; };
  globalThis.cancelAnimationFrame = key => callbacks.delete(key);
  t.after(() => {
    if (originalFrame) globalThis.requestAnimationFrame = originalFrame;
    else delete globalThis.requestAnimationFrame;
    if (originalCancel) globalThis.cancelAnimationFrame = originalCancel;
    else delete globalThis.cancelAnimationFrame;
  });
  const tick = () => {
    const pending = [...callbacks.values()];
    callbacks.clear();
    for (const callback of pending) callback();
  };
  const preview = { dataset: {} };
  const inspection = createGaragePreviewInspection({ open: true }, preview, () => ({
    inspectGarageStudio: () => ({ minX: -.2, maxX: .2, minY: -.1, maxY: .5, inFrame: true, frame: ++sampled }),
  }));
  inspection.inspect();
  tick();
  inspection.invalidate();
  tick();
  assert.equal(sampled, 0, 'do not sample the invalidated view');
  for (let i = 0; i < 4; i++) tick();
  assert.equal(sampled, 2, 'publish only after two fresh drawn frames agree');
  assert.equal(preview.dataset.carInFrame, 'true');
});

test('Garage Stage inspection waits for its own presented frame, not the previous Home camera', () => {
  const line = read('world.js').split('\n').find(l => l.includes('inspectGarageStudio()'));
  assert.match(line, /renderPass\.scene\s*!==\s*garageStage\.scene/);
  assert.match(line, /canvas\.hasAttribute\('data-frame-loading'\)/);
  assert.match(line, /garageStage\.inspectBounds\(camera\), frame: renderer\.info\.render\.frame/);
  assert.match(read('garage-ui.ts'), /attributeFilter: \['data-garage-model-instances', 'data-frame-loading'\]/);
});

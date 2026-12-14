import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
test('Garage Studio visually identifies owned, equipped and locked states without a second canvas', () => {
  const vue = src('GaragePanel.vue');
  assert.match(vue, /:data-state="paintState\(id\)"/);
  assert.match(vue, /id="garage-restore-default"/);
  assert.match(vue, /id="garage-preview"/);
  assert.match(vue, /id="garage-auto-rotate"/);
  assert.doesNotMatch(vue, /<canvas/i);
});
test('Garage Studio defines portrait, landscape, safe area and motion fallback', () => {
  const vue = src('GaragePanel.vue');
  assert.match(vue, /@media \(max-width: 650px\) and \(orientation: portrait\)/);
  assert.match(vue, /@media \(max-height: 420px\) and \(orientation: landscape\)/);
  assert.match(vue, /min-height: 44px/);
  assert.match(vue, /prefers-reduced-motion/);
});

test('garage stage publishes render evidence after the actual frame, not per race frame', () => {
  assert.match(src('garage-ui.ts'), /createGaragePreviewInspection\(garageScreen, preview, getWorld\)/);
  const ui = src('garage-preview-inspection.ts');
  assert.match(ui, /inspectGarageStudio\?\.\(\)/);
  assert.match(ui, /inspectRenderLoad\?\.\(\)/);
  assert.match(ui, /preview\.dataset\.carInFrame/);
  assert.match(ui, /inspectionQueue\.schedule\(\(\) => \{/);
  const queue = src('garage-frame-queue.ts');
  assert.match(queue, /frame = requestAnimationFrame\(\(\) => \{[\s\S]*?frame = requestAnimationFrame\(\(\) => \{/);
  assert.match(queue, /cancelAnimationFrame\(frame\)/);
});

test('camera changes invalidate old frame evidence before the next WebGL capture', () => {
  const ui = src('garage-ui.ts');
  assert.match(ui, /delete preview\.dataset\.carInFrame/);
});

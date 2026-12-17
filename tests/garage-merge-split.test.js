import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { garagePanelCopy } from '../src/garage-panel-copy.ts';
import { createGarageBoundsInspector } from '../src/garage-stage-bounds.ts';

const source = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');

test('Garage panel copy lives in its own module with matching locale keys', () => {
  const zh = garagePanelCopy(true, true), en = garagePanelCopy(false, false);
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
  assert.equal(zh.camera, '鏡頭控制');
  assert.equal(en.store, 'Store Preview');
  assert.equal(garagePanelCopy(false, true).store, 'Demo Store');
  assert.doesNotMatch(source('GaragePanel.vue'), /doorUnavailable: '/, 'the panel keeps no second copy table');
});

test('Garage stage delegates silhouette measurement to its bounds module', () => {
  assert.equal(typeof createGarageBoundsInspector, 'function');
  const stage = source('garage-stage.ts');
  assert.match(stage, /createGarageBoundsInspector\(car, aero\.group, studioViewProjection, \(\) => articulated\)/);
  assert.doesNotMatch(stage, /function inspectBounds\(/);
});

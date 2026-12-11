import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');

test('studio uses an independent Three.js scene and preserves the single renderer', () => {
  const stage = source('garage-stage.ts');
  assert.match(stage, /new THREE\.Scene\(\)/);
  assert.match(stage, /makeCar\(CAR_STYLES\.roadster, undefined, true\)/, 'editable fallback frame must remain separate only in the shared Studio');
  assert.doesNotMatch(stage, /new THREE\.WebGLRenderer|document\.createElement\(['"]canvas/);
  const world = source('world.js');
  assert.match(world, /const stage = garageStage, drawStudio = \(\) => \{ renderPass\.scene = stage\.scene;/);
  assert.equal((world.match(/\bcreateRenderer\(canvas\)/g) ?? []).length, 1, 'Studio shares the original renderer');
  assert.match(world, /renderPass\.scene = scene/);
});
test('studio has bounded full-silhouette inspection and disposes stage-owned resources', () => {
  const stage = source('garage-stage.ts');
  assert.match(stage, /inspectBounds/);
  assert.match(stage, /setFromObject\(car\)/);
  assert.match(stage, /camera\.aspect/);
  assert.match(stage, /geometry\.dispose\(\)/);
});

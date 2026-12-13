import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, HemisphereLight, DirectionalLight } from 'three';
import { createTourBoreLighting } from '../src/world-tour-lighting.ts';

test('Alpine bore lamps keep their shader light count while intensity fades', () => {
  const scene = new Scene(), ambient = new HemisphereLight(), sun = new DirectionalLight();
  const update = createTourBoreLighting(scene, ambient, sun, new Set(['alpine', 'tokyo']), (_id, d, x, y) => [x, y, d]);
  const sections = [{ type: 'boost-tunnel', from: 100, to: 220 }];
  const lamps = scene.children;
  assert.deepEqual(lamps.map(light => light.visible), [false, false]);
  update('alpine', sections, 80, false);
  assert.deepEqual(lamps.map(light => [light.visible, light.intensity]), [[true, 0], [true, 0]]);
  update('alpine', sections, 160, false);
  assert.deepEqual(lamps.map(light => light.intensity), [.65, .65]);
  assert.deepEqual(lamps[1].position.toArray(), [11.7, 8, 181]);
  assert.ok(ambient.intensity < .98 && sun.intensity < .75);
  update('alpine', sections, 220, false);
  assert.deepEqual(lamps.map(light => [light.visible, light.intensity]), [[true, 0], [true, 0]]);
  update('tokyo', sections, 160, false);
  assert.deepEqual(lamps.map(light => light.visible), [false, false]);
  assert.equal(ambient.intensity, .8);
  assert.equal(sun.intensity, .49);
});

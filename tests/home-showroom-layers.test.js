import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Mesh, PerspectiveCamera } from 'three';
import { syncHomeShowroomCarLayers } from '../src/home-showroom.js';

test('the showroom camera respects the procedural car mask through GLB swaps and fallback', () => {
  const camera = new PerspectiveCamera(), player = new Group(), body = new Mesh(), aero = new Mesh();
  const roadster = new Mesh(), gt = new Mesh();
  camera.layers.set(29); // The painted showroom uses only its own render layer.
  body.layers.set(31); // garage-model.ts: isolate the procedural chassis underneath an authored model.
  player.add(body, aero, roadster);

  syncHomeShowroomCarLayers(player);
  assert.equal(camera.layers.test(roadster.layers), true);
  assert.equal(camera.layers.test(aero.layers), true);
  assert.equal(camera.layers.test(body.layers), false);

  player.remove(roadster);
  player.add(gt);
  syncHomeShowroomCarLayers(player);
  assert.equal(camera.layers.test(gt.layers), true);
  assert.equal(camera.layers.test(body.layers), false);

  player.remove(gt);
  body.layers.set(0); // loader fallback: no authored car, so the procedural chassis is again correct.
  syncHomeShowroomCarLayers(player);
  assert.equal(camera.layers.test(body.layers), true);
});

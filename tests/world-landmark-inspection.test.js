import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene } from 'three';
import { inspectLandmarks } from '../src/world-landmark-inspection.js';
import { terrainHeight } from '../src/world-tour-terrain-profile.js';

test('inspection counts visible geometry at a clipped edge of a large landmark', () => {
  const camera = new PerspectiveCamera(90, 1, .1, 100);
  const scene = new Scene();
  // The near edge is on screen but the 9x9 grid of the *uncropped* projected box begins offscreen.
  const mountain = new Mesh(new PlaneGeometry(107, 5), new MeshBasicMaterial());
  mountain.position.set(60, 0, -10);
  scene.add(mountain);
  scene.updateMatrixWorld(true);

  const [result] = inspectLandmarks(scene, camera, [mountain]);
  assert.ok(result.minX > .6 && result.minX < 1);
  assert.ok(result.maxX > 10);
  assert.equal(result.unobstructed, 1, 'the portion actually in the viewport is fully visible');

  const rock = new Mesh(new PlaneGeometry(20, 20), new MeshBasicMaterial());
  rock.position.set(6, 0, -5);
  scene.add(rock);
  scene.updateMatrixWorld(true);
  assert.equal(inspectLandmarks(scene, camera, [mountain])[0].unobstructed, 0, 'a real occluder still fails');
});

test('the Alpine Home camera sits on the open side of the vista without flattening the chute', () => {
  assert.equal(terrainHeight('alpine', 6240, -1, 16), -1, 'keep the road shoulder');
  assert.ok(terrainHeight('alpine', 6240, -1, 39) < -8, 'clear the foreground bank below the peak');
  assert.ok(terrainHeight('alpine', 6240, 1, 39) > 12, 'keep the opposite hillside');
  assert.ok(terrainHeight('alpine', 6450, -1, 39) > 12, 'restore the far bank continuously before the chute');
});

test('the Coastal low-detail cape opens the foreground sightline below the lighthouse', () => {
  assert.equal(terrainHeight('coastal', 1690, -1, 48, true), 2);
  assert.equal(terrainHeight('coastal', 1690, -1, 92, true), 2, 'keep the outer cape shelf level');
  assert.ok(Math.abs(terrainHeight('coastal', 1690, -1, 15, true) + 1) < .3, 'leave the shoulder at road grade');
  const lighthouseFoot = terrainHeight('coastal', 1630, -1, 68, true);
  assert.equal(lighthouseFoot, 2, 'seat the lighthouse on the level cape');
});

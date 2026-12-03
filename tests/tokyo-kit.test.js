import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { TOKYO_RAIL, isTokyoLandmarkDistrict } from '../src/tokyo-layout.ts';
import { createTokyoScenery } from '../src/tokyo-scenery.ts';
import { sceneryPlan } from '../src/world-tour-scenery.js';
import { TUNNEL_CEILING } from '../src/game.js';

const source = async () => (await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene;

test('Tokyo’s optimized rail span clears the four lanes and matches the playable tunnel ceiling', async () => {
  const kit = await source();
  kit.updateMatrixWorld(true);
  const span = kit.getObjectByName('rail_span');
  let ceiling = Infinity;
  const point = new Vector3();
  span.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      if (Math.abs(point.x) < 12) ceiling = Math.min(ceiling, point.y * TOKYO_RAIL.heightScale);
    }
  });
  assert.ok(ceiling >= TUNNEL_CEILING && ceiling < TUNNEL_CEILING + .25, `lowest detail is ${ceiling} m`);
  const tower = new Box3().setFromObject(kit.getObjectByName('tower'));
  const far = new Box3().setFromObject(kit.getObjectByName('tower_far'));
  assert.ok(tower.max.distanceTo(far.max) < .08 && tower.min.distanceTo(far.min) < .08, 'tower LOD matches the street silhouette');
});

test('Tokyo keeps streamed geometry within the instance buffers on the full construction approach', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  layer.show(true);
  for (let distance = 2500; distance < 5000; distance += 65) {
    layer.stream(distance, 'high', 2, false);
    for (const mesh of layer.root.children.filter(item => item.isInstancedMesh)) {
      assert.ok(mesh.count <= mesh.instanceMatrix.count, `${mesh.name}/${distance} overflows its instances`);
    }
  }
  layer.detach();
  assert.equal(layer.root.visible, false);
});

test('the old roadside trains stay outside the visible roadway in landmark districts at every quality', () => {
  const trains = Array.from({ length: 84 }, (_, i) => sceneryPlan('tokyo', i)).flat()
    .filter(item => item.kind === 'train' && isTokyoLandmarkDistrict(item.distance));
  assert.ok(trains.length > 0);
  for (const item of trains) assert.ok(item.offset - 19 * item.size >= 17 - 1e-9);
});

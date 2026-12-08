import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Box3, Group, Matrix4, Object3D } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { clashDepth, placedSlabs } from '../src/tokyo-clash.ts';
import { createTokyoKobanFallback } from '../src/tokyo-koban-fallback.ts';
import { createTokyoPlacer } from '../src/tokyo-placement.ts';
import { createTokyoScenery } from '../src/tokyo-scenery.ts';
import { tokyoFallbackShops, tokyoShopPlan } from '../src/tokyo-shops-plan.ts';
import { tokyoInfraSlabs } from '../src/tokyo-street-infra-plan.ts';
import { planTokyoStreetInfra } from '../src/tokyo-street-infra-planner.ts';
import { TOKYO_YATAI_BOXES } from '../src/tokyo-yatai-plan.ts';
import { tokyoVendorFallbackPlan } from '../src/tokyo-yatai-procedural.ts';
import { detailPlan } from '../src/world-tour-scene.js';
import { SCENERY_CHUNK_METRES, tokyoPropSlabs } from '../src/world-tour-scenery.js';

const layout = tokyoLayout();
const plot = tokyoShopPlan(layout).find(shop => shop.piece === 'shop_koban');

test('the no-download street preserves an anchor for each signed storefront', () => {
  assert.deepEqual(tokyoFallbackShops(tokyoShopPlan(layout)).map(({ at, piece }) => [at, piece]), [
    [567, 'shop_konbini'], [583, 'shop_izakaya'], [655, 'shop_koban'],
  ]);
});

test('the no-download Koban fits the authored plot with two draws and clear neighboring streets', () => {
  const parent = new Group(), fallback = createTokyoKobanFallback(parent);
  fallback.light(true);
  fallback.update(false, 610);
  assert.equal(parent.children.length, 0);
  fallback.update(true, 610);
  const [box] = parent.children;
  assert.ok(box.visible);
  const [body, lamp] = box.children;
  assert.equal(box.children.length, 2);
  assert.ok(box.children.every(mesh => mesh.isMesh && mesh.material.vertexColors && mesh.material.map === null));
  assert.ok((body.geometry.index.count + lamp.geometry.index.count) / 3 <= 148);

  const pose = new Object3D();
  createTokyoPlacer()(pose, plot);
  assert.ok(box.matrix.equals(pose.matrix));
  const bounds = new Box3();
  for (const mesh of box.children) {
    mesh.geometry.computeBoundingBox();
    bounds.union(mesh.geometry.boundingBox);
  }
  const slabs = placedSlabs(plot, [[...bounds.min.toArray(), ...bounds.max.toArray()]]);
  assert.ok(bounds.min.x >= -2.56 && bounds.max.x <= 2.56 && bounds.max.y <= 3.04);
  const chunk = Math.floor(plot.at / SCENERY_CHUNK_METRES);
  for (const tier of ['low', 'medium', 'high']) for (const c of [chunk - 1, chunk, chunk + 1]) {
    for (const prop of detailPlan('tokyo', c, tier, true))
      assert.equal(clashDepth(slabs, tokyoPropSlabs(prop)), 0, `${tier} ${prop.kind} at ${prop.distance}`);
  }
  for (const item of planTokyoStreetInfra()) assert.equal(clashDepth(slabs, tokyoInfraSlabs(item)), 0, item.piece);
  for (const item of tokyoVendorFallbackPlan()) assert.equal(clashDepth(slabs, placedSlabs(item, TOKYO_YATAI_BOXES[item.node])), 0, item.node);

  const day = lamp.material.color.r;
  fallback.light(false);
  assert.ok(lamp.material.color.r > day);
  fallback.update(true, 4780);
  assert.equal(box.visible, false);
  fallback.update(false, 610);
  assert.equal(box.visible, false);
  fallback.update(true, 610);
  assert.deepEqual(parent.children, [box]);
  assert.ok(box.visible);
  const disposals = [];
  for (const resource of [body.geometry, body.material, lamp.geometry, lamp.material])
    resource.addEventListener('dispose', () => disposals.push(resource));
  fallback.dispose();
  fallback.dispose();
  assert.equal(disposals.length, 4);
  assert.equal(parent.children.length, 0);
});

test('when only the shop GLB is missing the detailed streets leave the Koban plot open', async () => {
  const { scene } = await parseGlb(readFileSync(new URL('../public/models/tokyo-afterdark/tokyo-afterdark.glb', import.meta.url)));
  const layer = createTokyoScenery();
  layer.attach(scene);
  layer.show(true);
  assert.equal(layer.hasKoban, false);
  const place = createTokyoPlacer(), pose = new Object3D(), actual = new Matrix4();
  function drawsHouseAt(house, node) {
    place(pose, house);
    const source = scene.getObjectByName(node).getObjectByProperty('isMesh', true);
    const expected = new Matrix4().multiplyMatrices(pose.matrix, source.matrixWorld);
    const instance = layer.root.children.find(child => child.name === node);
    for (let i = 0; i < instance.count; i++) {
      instance.getMatrixAt(i, actual);
      if (actual.elements.every((value, n) => Math.abs(value - expected.elements[n]) < .001)) return true;
    }
    return false;
  }
  const neighbor = layout.find(item => item !== plot.replaces && item.piece === plot.replaces.piece && Math.abs(item.at - plot.at) < 75);
  for (const [tier, node] of [['high', 'house_hip'], ['medium', 'house_hip_medium']]) {
    layer.stream(610, tier);
    assert.equal(drawsHouseAt(plot.replaces, node), false);
    assert.equal(drawsHouseAt(neighbor, node), true);
  }
  layer.detach();
});

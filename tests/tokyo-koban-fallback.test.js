import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Group, Matrix4, Object3D } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { clashDepth, placedSlabs } from '../src/tokyo-clash.ts';
import { createTokyoShopFallback } from '../src/tokyo-shop-fallback.ts';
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

test('the no-download shops share four bounded draws, respect motion and retire past their plots', () => {
  const parent = new Group(), fallback = createTokyoShopFallback(parent);
  fallback.light(true);
  fallback.update(false, 610);
  assert.equal(parent.children.length, 0);
  fallback.update(true, 540, -3);
  const [root] = parent.children;
  const shops = tokyoFallbackShops(tokyoShopPlan(layout));
  assert.ok(root.visible);
  assert.equal(root.children.length, 4);
  assert.ok(root.children.every(mesh => mesh.isMesh && mesh.material.vertexColors && mesh.material.map === null));
  assert.ok(root.children.reduce((triangles, mesh) => triangles + mesh.geometry.index.count / 3, 0) <= 300);
  const izakaya = root.getObjectByName('Izakaya fallback lanterns and noren');
  const konbini = root.getObjectByName('Konbini fallback glazing');
  const angle = izakaya.rotation.x, day = konbini.material.color.r;
  fallback.update(true, 540, -2);
  assert.notEqual(izakaya.rotation.x, angle);
  assert.notEqual(konbini.material.color.r, day);
  fallback.update(true, 540, 0, true);
  const calm = izakaya.rotation.x, calmDay = konbini.material.color.r;
  fallback.update(true, 540, 3, true);
  assert.equal(izakaya.rotation.x, calm);
  assert.equal(konbini.material.color.r, calmDay);
  fallback.light(false);
  assert.ok(konbini.material.color.r > calmDay);
  for (const shop of shops) {
    const box = shop === shops[2] ? [-2.55, 0, -1.94, 2.55, 3.04, 2.27] : [-2.91, 0, -2.21, 2.91, 3.59, 2.38];
    const slabs = placedSlabs(shop, [box]), chunk = Math.floor(shop.at / SCENERY_CHUNK_METRES);
    for (const tier of ['low', 'medium', 'high']) for (const c of [chunk - 1, chunk, chunk + 1]) {
      for (const prop of detailPlan('tokyo', c, tier, true))
        assert.equal(clashDepth(slabs, tokyoPropSlabs(prop)), 0, shop.piece + ' and ' + prop.kind);
    }
    for (const item of planTokyoStreetInfra()) assert.equal(clashDepth(slabs, tokyoInfraSlabs(item)), 0, item.piece);
    for (const item of tokyoVendorFallbackPlan()) assert.equal(clashDepth(slabs, placedSlabs(item, TOKYO_YATAI_BOXES[item.node])), 0, item.node);
  }
  fallback.update(true, 4780);
  assert.equal(root.visible, false);
  fallback.update(false, 610);
  assert.equal(root.visible, false);
  fallback.update(true, 610);
  assert.deepEqual(parent.children, [root]);
  const disposals = [];
  for (const mesh of root.children) for (const resource of [mesh.geometry, mesh.material])
    resource.addEventListener('dispose', () => disposals.push(resource));
  fallback.dispose();
  fallback.dispose();
  assert.equal(disposals.length, 8);
  assert.equal(parent.children.length, 0);
});

test('when only the shop GLB is missing the detailed streets leave the Koban plot open', async () => {
  const { scene } = await parseGlb(readFileSync(new URL('../public/models/tokyo-afterdark/tokyo-afterdark.glb', import.meta.url)));
  const layer = createTokyoScenery();
  layer.attach(scene);
  layer.show(true);
  assert.equal(layer.hasShopKit, false);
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
  const fallbackPlots = tokyoFallbackShops(tokyoShopPlan(layout)).map(shop => shop.replaces);
  const neighbor = layout.find(item => !fallbackPlots.includes(item) && !item.highOnly &&
    item.piece === plot.replaces.piece && Math.abs(item.at - plot.at) < 160);
  for (const [tier, node] of [['high', 'house_hip'], ['medium', 'house_hip_medium']]) {
    layer.stream(610, tier);
    assert.equal(drawsHouseAt(plot.replaces, node), false);
    assert.equal(drawsHouseAt(neighbor, node), true);
  }
  layer.detach();
});

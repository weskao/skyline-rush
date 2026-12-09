import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Matrix4, Object3D } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { createTokyoPlacer } from '../src/tokyo-placement.ts';
import { tokyoShopPlan } from '../src/tokyo-shops-plan.ts';
import { createTokyoShops, isTokyoShops } from '../src/tokyo-shops.ts';
import { createTokyoScenery } from '../src/tokyo-scenery.ts';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { TOKYO_YATAI_MODEL } from '../src/tokyo-yatai-manifest.ts';
import { tokyoYataiPlan } from '../src/tokyo-yatai-plan.ts';

const filename = 'models/tokyo-shops/tokyo-shops.glb';

test('a partial shop GLB keeps the houses, then the valid kit swaps LODs and releases only owned resources', async () => {
  const { scene } = await parseGlb(readFileSync(new URL('../public/' + filename, import.meta.url)));
  const layout = tokyoLayout();
  const draft = tokyoShopPlan(layout);
  const shops = createTokyoShops(layout, createTokyoPlacer());
  const corrupt = scene.clone();
  corrupt.getObjectByName('shop_soba_lod1').removeFromParent();
  assert.equal(isTokyoShops(corrupt), true);
  assert.equal(isTokyoShops(new Object3D()), false);
  assert.throws(() => shops.attach(corrupt), /shop_soba_lod1/);
  assert.equal(shops.replaces(draft[0].replaces), false);
  assert.equal(shops.root.children.length, 0);

  shops.attach(scene);
  assert.throws(() => shops.attach(corrupt), /shop_soba_lod1/);
  assert.equal(shops.replaces(draft[0].replaces), true);
  assert.equal(shops.replaces({ ...draft[0].replaces }), false);
  for (const quality of ['high', 'medium', 'ultra', 'low', 'high']) {
    const visible = draft.filter(shop => shop.at >= 500 && shop.at <= 900 && (quality !== 'medium' || !shop.highOnly));
    shops.stream(500, 900, quality);
    const drawn = shops.root.children.filter(mesh => mesh.visible);
    assert.ok(drawn.every(mesh => mesh.name.endsWith('_lod1') === (quality === 'medium') && mesh.boundingSphere.radius > 0));
    assert.equal(drawn.reduce((total, mesh) => total + mesh.count, 0), quality === 'low' ? 0 : visible.length * 2);
    if (quality === 'low') assert.equal(shops.replaces(draft[0].replaces), false);
  }
  const lit = shops.root.children.find(mesh => mesh.material.name === 'Shop glow');
  const night = lit.material.color.r;
  shops.light(true);
  assert.ok(lit.material.color.r < night);
  shops.light(false);
  assert.equal(lit.material.color.r, night);
  const disposed = [];
  lit.addEventListener('dispose', () => disposed.push('instance'));
  lit.material.addEventListener('dispose', () => disposed.push('glow'));
  lit.geometry.addEventListener('dispose', () => disposed.push('borrowed geometry'));
  shops.detach();
  shops.detach();
  assert.equal(shops.replaces(draft[0].replaces), false);
  assert.equal(shops.root.children.length, 0);
  assert.deepEqual(disposed.sort(), ['glow', 'instance']);
});

test('konbini lights vary gently through GO on both LODs, while other shops stay steady', async () => {
  const { scene } = await parseGlb(readFileSync(new URL('../public/' + filename, import.meta.url)));
  const shops = createTokyoShops(tokyoLayout(), createTokyoPlacer());
  shops.attach(scene);
  shops.stream(500, 900, 'high');
  const glow = name => shops.root.children.find(mesh => mesh.name === name && mesh.material.name === 'Shop glow').material;
  const konbini = glow('shop_konbini'), medium = glow('shop_konbini_lod1'), ramen = glow('shop_ramen');
  const base = konbini.color.r, steady = ramen.color.r;
  shops.ambience(-2, false);
  assert.notEqual(konbini.color.r, base);
  assert.ok(Math.abs(konbini.color.r / base - 1) < .05);
  assert.equal(konbini.color.r, medium.color.r);
  shops.ambience(-.0001, false);
  const last = konbini.color.r;
  shops.ambience(0, false);
  assert.ok(Math.abs(konbini.color.r - last) < .001);
  assert.equal(ramen.color.r, steady);
  shops.ambience(1, true);
  assert.equal(konbini.color.r, base);
  shops.detach();
});

test('a house-mounted fitting stays with the fallback house and disappears when its storefront loads', async () => {
  const load = async path => (await parseGlb(readFileSync(new URL('../public/' + path, import.meta.url)))).scene;
  const [kit, shops, props] = await Promise.all([load(TOKYO_MODEL.url), load(filename), load(TOKYO_YATAI_MODEL.url)]);
  const layer = createTokyoScenery();
  layer.attach(kit);
  layer.attach(props, 'props');
  layer.show(true);
  const fixture = tokyoYataiPlan().find(item => item.node === 'ac_unit' && item.host?.at === 6310 && item.lateral > 0);
  assert.ok(fixture);
  const part = props.getObjectByName(fixture.node).getObjectByProperty('isMesh', true);
  const batch = layer.root.getObjectByProperty('geometry', part.geometry);
  const anchor = new Object3D(), actual = new Matrix4();
  createTokyoPlacer()(anchor, fixture);
  const expected = anchor.matrix.clone().multiply(part.matrixWorld);
  const drawn = () => Array.from({ length: batch.count }, (_, i) => {
    batch.getMatrixAt(i, actual);
    return actual.elements.every((n, j) => Math.abs(n - expected.elements[j]) < .001);
  }).some(Boolean);
  try {
    layer.stream(6300, 'high');
    assert.ok(drawn(), 'fallback house has its mounted AC unit');
    layer.attach(shops);
    layer.stream(6300, 'high');
    assert.ok(!drawn(), 'the AC unit belongs to the replaced house wall');
  } finally { layer.detach(); }
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Object3D } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { createTokyoPlacer } from '../src/tokyo-placement.ts';
import { tokyoShopPlan } from '../src/tokyo-shops-plan.ts';
import { createTokyoShops, isTokyoShops } from '../src/tokyo-shops.ts';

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

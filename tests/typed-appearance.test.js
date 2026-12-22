import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAINTS, ownedPaints } from '../src/appearance.ts';

test('typed Garage paint catalog preserves progression unlock order and exact colors', () => {
  assert.deepEqual(ownedPaints(0), ['pearl', 'crimson', 'matte-gray', 'eclipse-yellow']);
  assert.deepEqual(ownedPaints(6), ['pearl', 'crimson', 'matte-gray', 'eclipse-yellow', 'aurora', 'glacier']);
  assert.deepEqual(ownedPaints(24), ['pearl', 'crimson', 'matte-gray', 'eclipse-yellow', 'aurora', 'glacier', 'coral', 'cobalt', 'obsidian']);
  assert.equal(PAINTS.cobalt.paint, '#2456c4');
  assert.deepEqual(PAINTS.obsidian.light, [2.4, 0.02, 0.05]);
});

test('Matte Gray is a flat finish: rough, barely metallic, clearcoat dropped only while it is worn', async () => {
  const THREE = await import('three');
  const { applyPaintFinish } = await import('../src/appearance.ts');
  const matte = PAINTS['matte-gray'];
  assert.equal(matte.stars, 0);
  assert.ok(matte.roughness >= 0.78 && matte.roughness <= 0.85);
  assert.ok(matte.metalness >= 0.05 && matte.metalness <= 0.1);
  assert.equal(matte.matte, true);
  const material = new THREE.MeshPhysicalMaterial({ clearcoat: 0.86 });
  applyPaintFinish(material, matte);
  assert.equal(material.clearcoat, 0);
  assert.equal(material.roughness, matte.roughness);
  applyPaintFinish(material, PAINTS.pearl);
  assert.equal(material.clearcoat, 0.86, 'a glossy paint restores the material\'s own clearcoat');
  assert.equal(material.metalness, PAINTS.pearl.metalness);
  for (const id of Object.keys(PAINTS)) if (id !== 'matte-gray') assert.equal(PAINTS[id].matte, undefined, id + ' is unchanged');
  const standard = new THREE.MeshStandardMaterial();
  applyPaintFinish(standard, matte, 0.9);
  assert.equal(standard.roughness, 0.9, 'callers can pass an adjusted roughness');
  assert.equal('clearcoat' in standard, false, 'no clearcoat appears on a material without one');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Matrix4, Mesh, MeshStandardMaterial, Object3D, Texture } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { NEON_PIECES } from '../src/neon-scenery-plan.ts';
import { createNeonScenery } from '../src/neon-scenery.ts';

test('Neon crane lamps use one isolated existing-atlas material in both LOD pools', () => {
  const group = new Object3D(), geometry = new BoxGeometry();
  const emissiveMap = new Texture(), map = new Texture();
  const shared = new MeshStandardMaterial({ emissive: 0xffffff, emissiveMap, map });
  for (const [piece, recipe] of Object.entries(NEON_PIECES)) {
    if (recipe.kit !== 'landmarks') continue;
    for (let lod = 0; lod < recipe.lods; lod++) {
      const mesh = new Mesh(geometry, shared);
      mesh.name = piece + '_lod' + lod;
      group.add(mesh);
    }
  }
  const kit = createNeonScenery(new Object3D());
  kit.attachKit('landmarks', group);
  const route = classicRoadRoute('neon');
  kit.update(route, 5100, 'high');
  const near = kit.group.getObjectByName('harbour_gantry:near');
  const far = kit.group.getObjectByName('harbour_gantry:far');
  const material = near.material;
  assert.equal(material.emissiveIntensity, 1.95);
  assert.equal(far.material, material);
  assert.notEqual(material, shared);
  assert.equal(shared.emissiveIntensity, 1.5);
  assert.equal(material.emissiveMap, emissiveMap);
  assert.equal(material.map, map);
  assert.equal(material.customProgramCacheKey(), shared.customProgramCacheKey());
  assert.equal(material.emissive.getHex(), shared.emissive.getHex());
  assert.equal(material.opacity, shared.opacity);
  assert.equal(material.depthWrite, shared.depthWrite);
  assert.deepEqual(kit.group.children.filter(o => o.material === material).map(o => o.name), [
    'harbour_gantry:near', 'harbour_gantry:far',
  ]);
  assert.equal(near.geometry, geometry);
  assert.equal(far.geometry, geometry);
  assert.ok(near.count > 0);
  const initial = new Matrix4();
  near.getMatrixAt(0, initial);
  kit.update(route, 5100, 'low');
  assert.equal(kit.group.visible, false);
  kit.update(route, 5100, 'high');
  assert.equal(kit.group.visible, true);
  const returned = new Matrix4();
  near.getMatrixAt(0, returned);
  assert.deepEqual(returned.elements, initial.elements);
  const freed = [];
  for (const [tag, owner] of [
    ['clone', material], ['atlas', emissiveMap], ['map', map], ['geometry', geometry], ['source', shared],
  ]) owner.addEventListener('dispose', () => freed.push(tag));
  kit.dispose();
  assert.deepEqual(freed, ['clone']);
});

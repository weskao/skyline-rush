import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

const names = ['Skyfall island terrace groves', 'Skyfall terrace tree trunks', 'Skyfall ancient terrace relics'];
const meshes = world => world.group.children
  .filter(node => node.name.startsWith('Skyfall streamed chunk'))
  .flatMap(chunk => names.map(name => chunk.getObjectByName(name)))
  .filter(mesh => mesh?.count > 0);

for (const quality of ['low', 'medium', 'high']) {
  test(`Skyfall ${quality} streams one immutable set of island props for the active world`, () => {
    const world = createSkyfallWorld(new Scene(), quality);
    try {
      world.setFocus([{ edgeId: 'approach', localS: 1200 }]);
      const initial = meshes(world);
      const versions = new Map();
      for (const name of names) {
        const found = initial.filter(mesh => mesh.name === name);
        assert.ok(found.length > 1);
        assert.equal(new Set(found.map(mesh => mesh.geometry)).size, 1, name);
        assert.equal(new Set(found.map(mesh => mesh.material)).size, 1, name);
        const {geometry, material} = found[0];
        let releasedGeometry = 0, releasedMaterial = 0;
        geometry.addEventListener('dispose', () => releasedGeometry++);
        material.addEventListener('dispose', () => releasedMaterial++);
        versions.set(name, { geometry, material, released: () => [releasedGeometry, releasedMaterial] });
      }
      const key = initial.find(mesh => mesh.name === names[0]).parent;
      const matrices = [...key.getObjectByName(names[0]).instanceMatrix.array];
      world.setFocus([{ edgeId: 'descent', localS: 1300 }]);
      assert.equal(key.parent, null);
      for (const mesh of meshes(world)) {
        const old = versions.get(mesh.name);
        assert.equal(mesh.geometry, old.geometry);
        assert.equal(mesh.material, old.material);
        assert.deepEqual(old.released(), [0, 0]);
      }
      world.setFocus([{ edgeId: 'approach', localS: 1200 }]);
      const returned = world.group.getObjectByName(key.name).getObjectByName(names[0]);
      assert.deepEqual([...returned.instanceMatrix.array], matrices, 'same artist-authored instance transforms after re-entry');
      world.dispose();
      world.dispose();
      for (const item of versions.values()) assert.deepEqual(item.released(), [1, 1]);
    } finally { world.dispose(); }
  });
}

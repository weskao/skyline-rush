import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

const forest = chunk => chunk.group.children.filter(o => o.name === 'monsoon-mixed-rainforest-canopy');
const triangles = mesh => (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
const snapshots = meshes => meshes.map(m => [m.instanceMatrix, m.instanceMatrix.version, m.instanceColor, m.material, m.count]);

test('distant outer forest saves triangles on trunks and upper foliage without changing instances, Low or the foreground', () => {
  const a = createMonsoonRuinsChunk({from: 3120, to: 3360, quality: 'medium'});
  const b = createMonsoonRuinsChunk({from: 3360, to: 3600, quality: 'medium'});
  try {
    const [trunk, , crown] = forest(a), [otherTrunk, , otherCrown] = forest(b);
    const parts = [trunk, crown], detailed = parts.map(m => m.geometry);
    const initialTriangles = parts.map(triangles), nearState = snapshots(parts);
    a.update(0, false, 'high', true);
    b.update(0, true, 'medium', true);
    assert.ok(parts.every((mesh, index) => triangles(mesh) < initialTriangles[index]),
      'each outer layer must reduce the distant triangle count');
    assert.deepEqual(snapshots(parts), nearState);
    assert.equal(trunk.geometry, otherTrunk.geometry);
    assert.equal(crown.geometry, otherCrown.geometry);
    assert.ok(parts.every(mesh => mesh.boundingSphere?.radius > 0), 'conservative bounds retained even if first updated at a distance');
    const sphere = parts.map(mesh => mesh.boundingSphere);
    const far = parts.map(mesh => mesh.geometry);
    const vertex = new Vector3();
    for (const [i, geometry] of far.entries()) {
      detailed[i].computeBoundingSphere();
      const outer = detailed[i].boundingSphere, position = geometry.attributes.position;
      for (let k = 0; k < position.count; k++) {
        vertex.fromBufferAttribute(position, k);
        assert.ok(vertex.distanceTo(outer.center) <= outer.radius + 1e-6,
          'distant vertices must remain inside the detailed local culling sphere');
      }
    }
    let disposed = 0;
    for (const geometry of far) geometry.addEventListener('dispose', () => disposed++);
    a.update(3, false, 'low', true);
    assert.deepEqual(parts.map(mesh => mesh.geometry), detailed);
    a.update(4, true, 'high', false);
    assert.deepEqual(parts.map(mesh => mesh.geometry), detailed);
    assert.deepEqual(parts.map(mesh => mesh.boundingSphere), sphere);
    a.dispose(); assert.equal(disposed, 0);
    b.dispose(); assert.equal(disposed, 2);
  } finally {
    a.dispose(); b.dispose();
  }
});

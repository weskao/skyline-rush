import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

for (const quality of ['low', 'medium', 'high']) {
  test(`Skyfall ${quality} shares the beam template while preserving transparent draw order`, () => {
    const scene = new Scene(), world = createSkyfallWorld(scene, quality);
    const beams = world.group.children.filter(mesh => mesh.name === 'Skyfall volumetric sky beam');
    try {
      assert.equal(beams.length, 6);
      assert.equal(new Set(beams.map(mesh => mesh.position.toArray().join(','))).size, 6);
      assert.equal(new Set(beams.map(mesh => mesh.geometry)).size, 1, 'one shared beam geometry');
      assert.equal(new Set(beams.map(mesh => mesh.material)).size, 1);
      assert.ok(beams.every(mesh => !mesh.isInstancedMesh && mesh.material.transparent && !mesh.material.depthWrite));
      const geo = beams[0].geometry;
      assert.deepEqual(geo.parameters, {
        radiusTop: 11, radiusBottom: 78, height: 460, radialSegments: 9, heightSegments: 1,
        openEnded: true, thetaStart: 0, thetaLength: Math.PI * 2,
      });
      let disposed = 0;
      geo.addEventListener('dispose', () => disposed++);
      world.setFocus([{ edgeId: 'descent', localS: 400 }]);
      assert.equal(disposed, 0, 'streamed chunk unload does not release world-owned beams');
      world.dispose();
      world.dispose();
      assert.equal(disposed, 1);
    } finally { world.dispose(); }
  });
}

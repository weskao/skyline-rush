import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { sampleVolcanicRoute, volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';

test('the first two volcanic sectors reuse the opaque shoulder batches for grounded basalt joints', () => {
  for (const edge of ['ground-0', 'ground-1']) {
    const length = volcanicEdgeLength(edge);
    for (let chunk = 0; chunk * 240 < length; chunk++) {
      const from = chunk * 240, to = Math.min(length, from + 240);
      const world = createVolcanicCrownChunk(edge, chunk, 'low');
      try {
        const names = ['left-terrain', 'right-terrain'];
        const walls = names.map(n => world.group.getObjectByName(n));
        const released = [0, 0];
        for (const [i, wall] of walls.entries()) {
          assert.equal(wall.material.transparent, false);
          assert.equal(wall.material.vertexColors, true);
          const p = wall.geometry.getAttribute('position');
          const c = wall.geometry.getAttribute('color');
          assert.equal(p.count, c.count);
          assert.ok(p.count > 150, 'jointed rock should be part of the shoulder buffer');
          assert.ok(p.count < 2300, 'bounded static geometry per shoulder');
          const range = new Set(Array.from(c.array).map(x => x.toFixed(3)));
          assert.ok(range.size > 12, 'broken crowns and mineral seams should vary in value');
          const firstCap = Math.ceil((to - from) / 4) * 6 + 72;
          const triangle = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(p, wall.geometry.index.getX(firstCap + j)));
          const upward = triangle[1].sub(triangle[0]).cross(triangle[2].sub(triangle[0]));
          assert.ok(upward.dot(new THREE.Vector3(...sampleVolcanicRoute(edge, from).up)) > 0);
          wall.geometry.addEventListener('dispose', () => released[i]++);
        }
        world.dispose();
        world.dispose();
        assert.deepEqual(released, [1, 1]);
      } finally { world.dispose(); }
      const geometry = createVolcanicCrownChunk(edge, chunk, 'medium');
      try {
        const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(), 0, 1);
        const meshes = ['left-terrain', 'right-terrain'].map(n => geometry.group.getObjectByName(n));
        for (let s = from; s <= to; s += 2) {
          const f = sampleVolcanicRoute(edge, s);
          const point = new THREE.Vector3(...f.point), right = new THREE.Vector3(...f.right), up = new THREE.Vector3(...f.up);
          ray.ray.direction.copy(up).negate();
          for (const lane of [-16, -8, 0, 8, 16]) {
            ray.ray.origin.copy(point).addScaledVector(right, lane).addScaledVector(up, .75);
            assert.equal(ray.intersectObjects(meshes).length, 0, `${edge} @ ${s}, lane ${lane}`);
          }
        }
      } finally { geometry.dispose(); }
    }
  }
  const later = createVolcanicCrownChunk('ground-2', 1, 'low');
  try { assert.equal(later.group.getObjectByName('left-terrain').material.vertexColors, false); }
  finally { later.dispose(); }
});

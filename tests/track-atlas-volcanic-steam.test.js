import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VOLCANIC_CROWN_EDGES, sampleVolcanicRoute, volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';

const EDGE = 'ground-2';
const at = (edge, s, lateral, height = 0) => {
  const f = sampleVolcanicRoute(edge, s);
  return new THREE.Vector3(...f.point).addScaledVector(new THREE.Vector3(...f.right), lateral)
    .addScaledVector(new THREE.Vector3(...f.up), height);
};

test('Volcanic vent gallery mounts its duct and basalt ribs to the shoulders without adding a draw or impeding lanes', () => {
  const chunk = createVolcanicCrownChunk(EDGE, 5, 'low');
  const outside = createVolcanicCrownChunk(EDGE, 3, 'low');
  try {
    chunk.group.updateMatrixWorld(true);
    const left = chunk.group.getObjectByName('left-terrain'), right = chunk.group.getObjectByName('right-terrain');
    const road = chunk.group.getObjectByName('physical-road'), foundation = chunk.group.getObjectByName('basalt-road-foundation');
    assert.equal(left.material, right.material, 'shared opaque shoulder material');
    assert.equal(left.material.transparent, false);
    assert.equal(left.material.vertexColors, true, 'the vent pipe and stone are baked into existing shoulder draws');
    assert.equal(foundation.material.vertexColors, false, 'no vertex-color flag leaks to an uncolored foundation');
    assert.equal(road.material.vertexColors, false);
    assert.equal(outside.group.getObjectByName('left-terrain').material.vertexColors, false);
    const sceneMeshes = g => g.children.filter(node => node.isMesh).length;
    assert.equal(sceneMeshes(chunk.group), sceneMeshes(outside.group));
    for (const mesh of [left, right]) {
      const positions = mesh.geometry.getAttribute('position'), color = mesh.geometry.getAttribute('color');
      assert.equal(color.count, positions.count);
      assert.ok(positions.count / 3 < 900);
    }
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    const half = VOLCANIC_CROWN_EDGES.find(e => e.id === EDGE).width / 2;
    for (const [s, side, soilOffset, elevation] of [
      [1215, -1, 6, 8], [1215, 1, 6, 8], [1230, -1, 5, 6],
    ]) {
      const base = at(EDGE, s, side * (half + soilOffset));
      ray.ray.origin.copy(base);
      ray.ray.origin.y += 25;
      const mesh = side < 0 ? left : right;
      const hits = ray.intersectObject(mesh);
      assert.ok(hits.some(hit => hit.point.y > base.y + elevation), 'raised rib or duct reaches above the shoulder');
      assert.ok(hits.some(hit => hit.point.y < base.y - 1), 'finish is grounded, with terrain beneath');
    }
    const box = new THREE.Box3().setFromObject(left).union(new THREE.Box3().setFromObject(right));
    let groundSamples = 0, airGap = Infinity;
    for (const edge of VOLCANIC_CROWN_EDGES) for (let s = 2; s < volcanicEdgeLength(edge.id); s += 3) {
      for (const lane of [-.49, -.25, 0, .25, .49]) {
        const point = at(edge.id, s, edge.width * lane);
        if (edge.mode === 'flight') airGap = Math.min(airGap, box.distanceToPoint(point));
        if (point.x < box.min.x || point.x > box.max.x || point.z < box.min.z || point.z > box.max.z) continue;
        groundSamples++;
        ray.ray.origin.copy(point);
        ray.ray.origin.y += 30;
        assert.ok(ray.intersectObjects([left, right]).every(hit => hit.point.y < point.y - .1),
          `${edge.id} at ${s}m, lane ${lane}`);
      }
    }
    assert.ok(groundSamples > 350);
    assert.ok(airGap > 35);
  } finally {
    chunk.dispose();
    outside.dispose();
  }
});

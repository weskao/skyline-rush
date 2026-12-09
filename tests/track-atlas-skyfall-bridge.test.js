import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SKYFALL_COURSE, getSkyfallEdgeLength, sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

const at = (edge, s, lateral, height = 0) => {
  const { point, right, up } = sampleSkyfallRoad(edge, s);
  return new THREE.Vector3(point.x, point.y, point.z)
    .addScaledVector(new THREE.Vector3(...right), lateral)
    .addScaledVector(new THREE.Vector3(...up), height);
};

test('Skyfall cable pylons and anchors mount on a batched deck frame and clear every ground and flight lane', () => {
  const world = createSkyfallWorld(new THREE.Scene(), 'low');
  try {
    world.setFocus([{ edgeId: 'midway-one', localS: 660 }]);
    world.group.updateMatrixWorld(true);
    const meshes = [];
    world.group.traverse(mesh => {
      if (mesh.name === 'Skyfall cable-stayed deck structure') meshes.push(mesh);
    });
    assert.equal(meshes.length, 1, 'one connected bridge kit and one opaque draw at low quality');
    const [structure] = meshes;
    assert.equal(structure.material.transparent, false);
    assert.equal(structure.geometry.index?.count / 3, 972);
    assert.ok(structure.geometry.getAttribute('position').count <= 1_944, 'reuse the shared corners of each beam face');
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    const height = (edge, s, lateral, rayHeight) => {
      const deck = at(edge, s, lateral);
      ray.ray.origin.copy(deck);
      ray.ray.origin.y += rayHeight;
      const hit = ray.intersectObject(structure, false)[0];
      return hit ? hit.point.y - deck.y : -Infinity;
    };
    for (const s of [595, 735]) for (const side of [-1, 1]) {
      assert.ok(height('midway-one', s, side * 16.45, 32) > 22, 'each pylon rises above its seat');
      assert.ok(height('midway-one', s + 36, side * 16.45, 5) > .3, 'cable socket is mounted just above deck');
      const underside = height('midway-one', s, side * 14, 1);
      assert.ok(underside > -2 && underside < -.3, 'crossbeam ties the girder back beneath the deck');
    }
    const bounds = new THREE.Box3().setFromObject(structure).expandByScalar(4);
    let checkedDeckLanes = 0, flightClearance = Infinity;
    for (const edge of SKYFALL_COURSE.edges) {
      for (let s = 3; s < getSkyfallEdgeLength(edge.id); s += 3) {
        for (const lane of [-.49, -.25, 0, .25, .49]) {
          const lateral = sampleSkyfallRoad(edge.id, s).width * lane;
          const point = at(edge.id, s, lateral);
          if (edge.mode === 'air') flightClearance = Math.min(flightClearance, bounds.distanceToPoint(point));
          if (!bounds.containsPoint(point)) continue;
          checkedDeckLanes++;
          assert.ok(height(edge.id, s, lateral, 3) < -.12,
            `${edge.id} at ${s}m, lane ${lane}`);
        }
      }
    }
    assert.ok(checkedDeckLanes > 400, `clearance sampled only ${checkedDeckLanes} deck lanes`);
    assert.ok(flightClearance > 100, `flight passes ${flightClearance}m too close to the bridge`);
    let released = false;
    structure.geometry.addEventListener('dispose', () => { released = true; });
    world.setFocus([{ edgeId: 'c-air', localS: 400 }]);
    assert.equal(released, true, 'bridge GPU geometry unloads with its road chunk');
  } finally {
    world.dispose();
  }
});

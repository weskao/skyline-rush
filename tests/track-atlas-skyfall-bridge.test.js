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
    assert.equal(meshes.length, 2, 'two straight crossings use one opaque mesh per owning chunk');
    const [original, second] = meshes.sort((a,b) => a.parent.name.localeCompare(b.parent.name));
    assert.equal(original.parent.name, 'Skyfall streamed chunk midway-one:1');
    assert.equal(second.parent.name, 'Skyfall streamed chunk midway-one:2');
    assert.equal(new Set(meshes.map(mesh => mesh.parent)).size, meshes.length);
    assert.equal(original.material, second.material, "adjacent crossings share one world-owned material");
    let materialDisposals = 0;
    original.material.addEventListener("dispose", () => materialDisposals++);
    for (const bridge of meshes) {
      const structure = bridge;
      assert.equal(structure.material.transparent, false);
      assert.equal(structure.geometry.index?.count / 3, 2_556);
      assert.ok(structure.geometry.getAttribute('position').count <= 5_112, 'reuse the shared corners of each beam face');
      const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
      const height = (edge, s, lateral, rayHeight) => {
        const deck = at(edge, s, lateral);
        ray.ray.origin.copy(deck);
        ray.ray.origin.y += rayHeight;
        const hit = ray.intersectObject(structure, false)[0];
        return hit ? hit.point.y - deck.y : -Infinity;
      };
      for (const s of (bridge === original ? [595, 735] : [960, 1100])) for (const side of [-1, 1]) {
        assert.ok(height('midway-one', s, side * 16.45, 32) > 22, 'each pylon rises above its seat');
        assert.ok(height('midway-one', s + 36, side * 16.45, 5) > .3, 'cable socket is mounted just above deck');
        const underside = height('midway-one', s, side * 14, 1);
        assert.ok(underside > -2 && underside < -.3, 'crossbeam ties the girder back beneath the deck');
      }
      const from = bridge === original ? 510 : 875;
      const colors = structure.geometry.attributes.color;
      const cyan = new THREE.Color(0x62d4e0);
      let badges = 0;
      for (let i = 0; i < colors.count; i+=24)
        if (Math.abs(colors.getX(i)-cyan.r)+Math.abs(colors.getY(i)-cyan.g)+Math.abs(colors.getZ(i)-cyan.b)<1e-6) badges++;
      assert.equal(badges, 18, 'nine cyan insertion plates on each side of the bridge');
      const warm = new THREE.Color(0xe8c07a);
      let lenses = 0;
      for (let i = 0; i < colors.count; i+=24)
        if (Math.abs(colors.getX(i)-warm.r)+Math.abs(colors.getY(i)-warm.g)+Math.abs(colors.getZ(i)-warm.b)<1e-6) lenses++;
      assert.equal(lenses, 8, 'four deck lamps on each side of the bridge');
      // Lamp masts follow the deck's own up vector, so probe them along it.
      const along = (s, lateral) => {
        const top = at('midway-one', s, lateral, 8), down = new THREE.Vector3(...sampleSkyfallRoad('midway-one', s).up).negate();
        const hit = new THREE.Raycaster(top, down).intersectObject(structure, false)[0];
        return hit ? 8 - hit.distance : -Infinity;
      };
      for (const side of [-1, 1]) for (const station of [36, 104, 172, 240]) {
        const s = from + station;
        assert.ok(along(s, side*15.48) > 6, 'each lamp mast rises from the outer rail to about 6 m');
        assert.ok(height('midway-one', s, side*14.5, 8) > 5.3, 'the lamp head hangs just inside the rail');
        assert.ok(height('midway-one', s, side*14.2, 8) < -.12, 'the lamp head stops short of the deck lanes');
      }
      for (const side of [-1, 1]) {
        for (const s of [from+9, from+70, from+147, from+227, from+300]) {
          const top = height('midway-one', s, side*15.48, 3);
          assert.ok(top > 1 && top < 1.6, 'outer handrail follows deck elevation');
          assert.ok(height('midway-one', s, side*14.7, 3) < -0.12, 'new rail does not enter the driveable deck');
        }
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
    }
    const released = [];
    for (const bridge of meshes) bridge.geometry.addEventListener('dispose', () => released.push(bridge));
    world.setFocus([{ edgeId: 'c-air', localS: 400 }]);
    assert.deepEqual(new Set(released), new Set(meshes), 'both bridge GPU geometries unload with their road chunks');
    assert.equal(materialDisposals, 0, 'the shared paint survives chunk unload');
    world.dispose();
    assert.equal(materialDisposals, 1, 'one world teardown releases the shared paint once');
  } finally {
    world.dispose();
  }
});

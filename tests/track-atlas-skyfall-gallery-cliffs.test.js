import assert from 'node:assert/strict';
import test from 'node:test';
import { DoubleSide, Group, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { addSkyfallCurvedCliff } from '../src/courses/skyfall-curved-cliff.ts';
import { getSkyfallEdgeLength, sampleSkyfallRoad, SKYFALL_COURSE } from '../src/courses/skyfall-archipelago.ts';

const CHUNK = 420;
// Full-height part of each face, between its tapered ends (0–14.412 km): [edge, from, to] in local metres.
const REACHES = [['approach', 480, 590], ['b-ground', 970, 1300], ['midway-two', 915, 1170], ['c-ground', 915, 1180], ['c-ground', 1585, 1970]];

function edgeCliffs(edge, material) {
  const group = new Group();
  for (let from = 0; from < getSkyfallEdgeLength(edge); from += CHUNK) addSkyfallCurvedCliff(group, edge, from, from + CHUNK, material);
  group.updateMatrixWorld(true);
  return group.children;
}

test('the Skyfall roads run beside layered rock instead of a bare edge', () => {
  const material = new MeshStandardMaterial({ side: DoubleSide }), ray = new Raycaster();
  for (const [edge, from, to] of REACHES) {
    const cliffs = edgeCliffs(edge, material);
    for (let s = from; s <= to; s += 35) {
      const f = sampleSkyfallRoad(edge, s), across = new Vector3(-f.right[0], -f.right[1], -f.right[2]);
      ray.set(new Vector3(f.point.x, f.point.y + 4, f.point.z), across);
      const hit = ray.intersectObjects(cliffs, false)[0];
      assert.ok(hit, `no rock left of ${edge} ${s} m`);
      assert.ok(hit.distance > f.width / 2 + 10 && hit.distance < 75, `${edge} ${s} m: rock at ${hit.distance.toFixed(1)} m`);
    }
    for (const cliff of cliffs) cliff.geometry.dispose();
  }
  material.dispose();
});

test('every Skyfall cliff stays clear of every road and flight lane', () => {
  const material = new MeshStandardMaterial({ side: DoubleSide }), ray = new Raycaster(), down = new Vector3(0, -1, 0);
  const cliffs = SKYFALL_COURSE.edges.flatMap(({ id }) => edgeCliffs(id, material));
  for (const cliff of cliffs) cliff.geometry.computeBoundingBox();
  for (const { id } of SKYFALL_COURSE.edges) for (let s = 0, length = getSkyfallEdgeLength(id); s <= length; s += 4) {
    const f = sampleSkyfallRoad(id, s);
    for (const a of [-.75, -.53, 0, .53, .75]) {
      const x = f.point.x + f.right[0] * f.width * a, z = f.point.z + f.right[2] * f.width * a;
      const near = cliffs.filter(({ geometry: { boundingBox: b } }) => x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z);
      ray.set(new Vector3(x, f.point.y + 500, z), down);
      for (const hit of ray.intersectObjects(near, false)) assert.ok(hit.point.y < f.point.y - 8, `${id} ${s} m: rock at road height`);
    }
  }
  // Each chunk carries at most one strip, so a strip never costs more than one draw there.
  assert.ok(cliffs.every(cliff => cliff.geometry.index.count / 3 <= 1220));
  for (const cliff of cliffs) cliff.geometry.dispose();
  material.dispose();
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Scene, Vector3 } from 'three';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';
import { FROSTBITE_CANYON_GRAPH as graph } from '../src/courses/frostbite-canyon.ts';
import { frostbiteFrame } from '../src/courses/frostbite-race.ts';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';

const race = createFrostbiteRaceScene(new Scene()), tiles = [];
race.group.traverse(o => { if (o.name === 'canyon-terrain') tiles.push(o); });
const settle = quality => { race.update(7000, quality); race.group.position.set(0, 0, 0); race.group.updateMatrixWorld(true); };

/** Metres where a level look at the bank, 6 m above the road, meets no steep face between the shoulder and 75 m out. */
function breaks(from, to, side) {
  const ray = new Raycaster(), out = [];
  ray.far = 75;
  for (let s = from; s <= to; s += 10) {
    const { point, right } = frostbiteFrame(s), at = new Vector3(point.x, point.y + 6, point.z);
    ray.set(at, new Vector3(side * right[0], 0, side * right[2]).normalize());
    const near = tiles.filter(t => t.geometry.boundingSphere.center.distanceTo(at) < t.geometry.boundingSphere.radius + 80);
    const hit = ray.intersectObjects(near, false)[0];
    if (!hit || Math.abs(hit.face.normal.y) > .5) out.push(s);
  }
  return out;
}

test('the ice wall runs on unbroken between the anchored ledges of every hairpin', () => {
  settle('high');
  for (const [from, to, side] of [[4140, 5060, -1], [5240, 5970, -1], [6610, 9790, 1], [6830, 8610, -1], [9410, 9790, -1]])
    assert.deepEqual(breaks(from, to, side), [], `${from} to ${to} m, ${side < 0 ? 'left' : 'right'}: metres with bare snow`);
});

test('the wall is part of the opaque terrain draw, stays off Low, and leaves the lower canyon open', () => {
  const routes = graph.edges.flatMap(({ id }) => {
    const length = routeLength(graph, id), n = Math.ceil(length / 5);
    return Array.from({ length: n + 1 }, (_, i) => sampleRoute(graph, id, length * i / n).point);
  });
  const bands = tiles.filter(t => t.geometry.userData.iceBandIndex !== undefined);
  let triangles = 0;
  for (const { geometry: g, material, parent } of bands) {
    const { iceBandIndex: from, iceBandVertex: first } = g.userData, p = g.attributes.position;
    assert.equal(parent.children.length, 1);
    assert.equal(material.transparent, false);
    const added = (g.index.count - from) / 3;
    assert.ok(added <= 900, `${parent.name}: ${added} triangles`);
    triangles += added;
    settle('low'); assert.equal(g.drawRange.count, from);
    settle('high'); assert.equal(g.drawRange.count, g.index.count);
    for (let i = first; i < p.count; i++)
      assert.ok(routes.every(([x,, z]) => Math.hypot(x - p.getX(i), z - p.getZ(i)) > 39), `${parent.name}: a corner within 39 m of a route`);
  }
  assert.ok(triangles > 0 && triangles < 9000, `${triangles} triangles`);
  // Right of the road the ground falls to the lower canyon here; the long view across it stays.
  assert.ok(breaks(4500, 5900, 1).length > 100);
});

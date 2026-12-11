import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Scene, Vector3 } from 'three';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';
import { FROSTBITE_CANYON_GRAPH as graph } from '../src/courses/frostbite-canyon.ts';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';

test('left hairpin ice shelves meet the visible slope, keep all branches clear and only render above Low', () => {
  const race = createFrostbiteRaceScene(new Scene());
  try {
    const pieces = [];
    race.group.traverse(mesh => {
      const g = mesh.geometry;
      if (g?.userData?.hairpinWallIndex !== undefined) pieces.push(mesh);
    });
    assert.ok(pieces.length > 0 && pieces.length <= 2, 'approach shelf shares its existing terrain tiles');
    const routes = graph.edges.flatMap(({ id }) => {
      const length = routeLength(graph, id), n = Math.ceil(length / 5);
      return Array.from({ length: n + 1 }, (_, i) => sampleRoute(graph, id, length * i / n).point);
    });
    let vertices = 0, faces = 0;
    for (const mesh of pieces) {
      const g = mesh.geometry;
      const origin = g.userData.hairpinWallVertex, indexStart = g.userData.hairpinWallIndex;
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = origin; i < p.count; i++) {
        vertices++;
        assert.ok(p.getX(i) > 720 && p.getX(i) < 965, 'only the outside of the first hairpin');
        assert.ok(p.getZ(i) < -3010 && p.getZ(i) > -3180);
        assert.ok(routes.every(([x,,z]) => Math.hypot(x - p.getX(i), z - p.getZ(i)) > 39));
      }
      assert.ok(uv.array.slice(origin * 2).includes(-1), 'shear mask on the exposed ice');
      for (let i = indexStart; i < g.index.count; i++) assert.ok(g.index.getX(i) >= origin);
      faces += (g.index.count - indexStart) / 3;
      race.update(5115, 'low');
      assert.equal(g.drawRange.count, indexStart);
      race.group.position.set(0, 0, 0);
      race.group.updateMatrixWorld(true);
      const down = new Vector3(0, -1, 0);
      for (let i = origin; i < p.count; i++) {
        const u = i - origin, edge = u < 8 || u >= 56 || u % 8 === 0 || u % 8 === 7;
        if (!edge) continue;
        const ray = new Raycaster(new Vector3(p.getX(i), p.getY(i) + 100, p.getZ(i)), down);
        const terrain = ray.intersectObject(mesh)[0];
        assert.ok(terrain && terrain.point.y > p.getY(i) + .25, `wall edge ${u} must join beneath the drawn terrain`);
      }
      race.update(5115, 'high');
      assert.equal(g.drawRange.count, g.index.count);
      race.update(5115, 'medium');
      assert.equal(g.drawRange.count, g.index.count);
    }
    assert.ok(vertices >= 42 && faces <= 104, 'multiple visible stepped tiers in a bounded triangle budget');
  } finally {
    race.dispose();
  }
});

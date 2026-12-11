import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';
import { DUNE_TEMPEST_RACE } from '../src/courses/dune-tempest-race.ts';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';

test('Dune lee crests rise on the outer bank without another terrain pass or infilling the race corridor', () => {
  const { graph, noRoad } = DUNE_TEMPEST_RACE;
  const terrain = createDuneTerrain();
  try {
    terrain.group.updateMatrixWorld(true);
    const tiles = terrain.group.children;
    assert.equal(new Set(tiles.map(tile => tile.material)).size, 1);
    assert.ok(tiles.every(tile => !tile.material.transparent && tile.geometry.index.count === 3456));
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    const sandAt = (x, z) => {
      ray.ray.origin.set(x, 180, z);
      const tile = tiles.find(tile => Math.abs(x - tile.position.x) <= 96 && Math.abs(z - tile.position.z) <= 96);
      assert.ok(tile, `no sand tile at ${x}, ${z}`);
      return ray.intersectObject(tile, false)[0]?.point.y;
    };
    for (const id of ['canyon-switchbacks', 'stone-ring-corridor']) {
      const width = graph.edges.find(edge => edge.id === id).width;
      for (let s = 8; s < routeLength(graph, id); s += 24) {
        const frame = sampleRoute(graph, id, s);
        for (const lateral of [-(width / 2 + 5), 0, width / 2 + 5]) {
          const [x, y, z] = frame.point.map((p, i) => p + frame.right[i] * lateral);
          assert.ok(sandAt(x, z) < y - .3, `${id}/${s}/${lateral}`);
        }
      }
    }
    const flight = 'canyon-air-crossing';
    for (const [from, to] of noRoad[flight]) {
      const [x, y, z] = sampleRoute(graph, flight, (from + to) / 2).point;
      assert.ok(sandAt(x, z) < y - 40, 'the open chasm remains open');
    }
    assert.ok(sandAt(-1030, -3600) > 33, 'the prominent lee ridge rises beyond the clean road shoulder');
  } finally {
    terrain.dispose();
  }
});

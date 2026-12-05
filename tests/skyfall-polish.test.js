import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SKYFALL_GRAPH, SKYFALL_COURSE, getSkyfallEdgeLength, sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';
import { routeSampleDistances, sampleRoute, sampleVisualRoute } from '../src/course-route-frame.ts';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

test('Skyfall rendered road frame stays continuous across every arc-length knot', () => {
  for (const edge of SKYFALL_GRAPH.edges) {
    const knots = routeSampleDistances(SKYFALL_GRAPH, edge.id);
    for (const s of knots.slice(1, -1)) {
      const a = sampleVisualRoute(SKYFALL_GRAPH, edge.id, s - .0001);
      const b = sampleVisualRoute(SKYFALL_GRAPH, edge.id, s + .0001);
      for (const axis of ['forward', 'right', 'up']) {
        assert.ok(Math.hypot(...a[axis].map((x, i) => x - b[axis][i])) < .001,
          edge.id + ' ' + s + ' ' + axis);
      }
      const p = sampleSkyfallRoad(edge.id, s);
      assert.deepEqual([p.point.x, p.point.y, p.point.z], sampleRoute(SKYFALL_GRAPH, edge.id, s).point);
    }
  }
});

test('Skyfall streams opaque lane edges and deck sides on every supported approach', () => {
  const env = createSkyfallWorld(new THREE.Scene(), 'low');
  try {
    for (const edge of SKYFALL_COURSE.edges) {
      env.setFocus([{edgeId: edge.id, localS: 90}]);
      for (const name of ['drive boundary', 'outer edge', 'deck fascia']) {
        const mesh = env.group.getObjectByName('Skyfall ' + edge.id + ' ' + name);
        assert.ok(mesh?.isMesh, edge.id + ' ' + name);
        assert.equal(mesh.material.transparent, false);
        assert.equal(mesh.material.depthWrite, true);
      }
      if (edge.mode === 'air') {
        env.setFocus([{edgeId: edge.id, localS: getSkyfallEdgeLength(edge.id) / 2}]);
        const gap = edge.gaps[0];
        for (const chunk of env.group.children) {
          if (!chunk.name.startsWith('Skyfall streamed chunk ' + edge.id + ':')) continue;
          const index = Number(chunk.name.split(':').at(-1));
          const from = index * 420, to = Math.min(from + 420, getSkyfallEdgeLength(edge.id));
          if (from > gap.from && to < gap.to) {
            assert.equal(chunk.getObjectByName('Skyfall ' + edge.id + ' drive boundary'), undefined);
            assert.equal(chunk.getObjectByName('Skyfall ' + edge.id + ' banked playable road').geometry.getAttribute('position').count, 0);
          }
        }
      }
    }
  } finally { env.dispose(); }
});

test('Skyfall decorative terrace objects are instanced and below the local road', () => {
  const env = createSkyfallWorld(new THREE.Scene(), 'low');
  try {
    for (const name of ['Skyfall island terrace groves', 'Skyfall ancient terrace relics']) {
      const mesh = env.group.getObjectByName(name);
      assert.ok(mesh?.isInstancedMesh, name);
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(0, matrix);
      const p = new THREE.Vector3().setFromMatrixPosition(matrix);
      assert.ok(p.y < sampleSkyfallRoad('approach', 100).point.y - 5);
    }
  } finally { env.dispose(); }
});

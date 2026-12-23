import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Scene, Vector3 } from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { RUBBLE_FACES } from '../src/courses/dune-verge-rubble.ts';
import { DUNE_CHUNK_METRES } from '../src/course-race-scene.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

const length = id => routeLength(graph, id), sample = (id, s) => sampleRoute(graph, id, s);
const VERGES = ['sunset-start', 'dune-s-bends', 'winding-wadi', 'dune-crest-cut', 'canyon-switchbacks', 'stone-ring-corridor'];

test('broken sandstone lines the sand verge inside the one opaque shoulder draw; Low keeps the bare shoulder', () => {
  const scene = new Scene(), terrain = createDuneTerrain();
  terrain.group.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 200);
  const roads = graph.edges.flatMap(edge => {
    const n = Math.ceil(length(edge.id) / 2);
    return Array.from({ length: n + 1 }, (_, i) => ({ p: sample(edge.id, length(edge.id) * i / n).point, w: edge.width / 2 }));
  });
  try {
    for (const id of VERGES) {
      let rocks = 0;
      for (let from = 0; from < length(id); from += DUNE_CHUNK_METRES) {
        const to = Math.min(length(id), from + DUNE_CHUNK_METRES);
        const chunk = createDuneTempestVisualChunk(scene, id, from, to, length, sample, 'high');
        try {
          const shoulders = chunk.group.children.filter(node => node.name === 'Dune shoulder');
          assert.equal(shoulders.length, 1);
          const { geometry, material } = shoulders[0];
          chunk.update(0, 'low', false);
          const all = geometry.index.count, bare = Math.min(all, geometry.drawRange.count);
          if (bare === all) continue;
          assert.ok(material.vertexColors && !material.transparent && material.depthWrite && !material.map);
          const at = geometry.attributes.position, addon = geometry.index.array.slice(bare, geometry.userData.rubbleEnd);
          assert.ok(addon.length <= 3 * 2000, `${id}/${from}: ${addon.length / 3} added triangles`);
          assert.equal(geometry.attributes.color.count, at.count);
          const middle = sample(id, (from + to) / 2).point;
          const near = roads.filter(({ p }) => Math.hypot(p[0] - middle[0], p[2] - middle[2]) < (to - from) / 2 + 100);
          for (let i = 0; i < addon.length; i += 3) {
            const [x, y, z] = [0, 1, 2].map(axis => (at.getComponent(addon[i], axis)
              + at.getComponent(addon[i + 1], axis) + at.getComponent(addon[i + 2], axis)) / 3);
            const { p, gap } = near.map(({ p, w }) => ({ p, gap: Math.hypot(p[0] - x, p[2] - z) - w }))
              .reduce((a, b) => (a.gap < b.gap ? a : b));
            assert.ok(gap > 6, `${id}/${from}: rubble ${gap.toFixed(2)} m from a road edge`);
            assert.ok(y < p[1] + 1.9, `${id}/${from}: rubble stands ${(y - p[1]).toFixed(2)} m over the road beside it`);
          }
          // Every rock is a run of the same faces: its lowest vertex is under the drawn sand, its top above it.
          const faces = RUBBLE_FACES * 3;
          assert.equal(addon.length % faces, 0);
          for (let i = 0; i < addon.length; i += faces) {
            const run = Array.from(addon.slice(i, i + faces));
            const low = run.reduce((a, b) => at.getY(a) < at.getY(b) ? a : b);
            const top = run.reduce((a, b) => at.getY(a) > at.getY(b) ? a : b);
            const sand = v => {
              ray.ray.origin.set(at.getX(v), at.getY(v) + 60, at.getZ(v));
              return ray.intersectObjects(terrain.group.children, false)[0].point.y;
            };
            assert.ok(at.getY(low) < sand(low), `${id}/${from}: rock ${i / faces} floats over the sand`);
            assert.ok(at.getY(top) > sand(top) + .05, `${id}/${from}: rock ${i / faces} is buried`);
            rocks++;
          }
          chunk.update(0, 'medium', false);
          assert.equal(Math.min(all, geometry.drawRange.count), all);
        } finally { chunk.dispose(); }
      }
      assert.ok(rocks >= length(id) / 25, `${id}: ${rocks} rocks`);
    }
  } finally { terrain.dispose(); }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Scene, Vector3 } from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { DUNE_CHUNK_METRES } from '../src/course-race-scene.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

const length = id => routeLength(graph, id), sample = (id, s) => sampleRoute(graph, id, s);
// Metres of verge per formation, and how many of them must be tall wind-cut pillars.
const EDGES = { 'sunset-start': [150, 3], 'dune-s-bends': [110, 5], 'winding-wadi': [110, 6],
  'dune-crest-cut': [130, 3], 'canyon-switchbacks': [80, 6], 'stone-ring-corridor': [90, 2] };

test('wind-eroded pillars and rock crust stand on the Dune verge inside the one shoulder draw', () => {
  const scene = new Scene(), terrain = createDuneTerrain();
  terrain.group.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 300);
  const roads = graph.edges.flatMap(edge => {
    const n = Math.ceil(length(edge.id) / 2);
    return Array.from({ length: n + 1 }, (_, i) => ({ p: sample(edge.id, length(edge.id) * i / n).point, w: edge.width / 2 }));
  });
  try {
    for (const [id, [spacing, pillars]] of Object.entries(EDGES)) {
      let rocks = 0, tall = 0;
      for (let from = 0; from < length(id); from += DUNE_CHUNK_METRES) {
        const to = Math.min(length(id), from + DUNE_CHUNK_METRES);
        const chunk = createDuneTempestVisualChunk(scene, id, from, to, length, sample, 'high');
        try {
          const shoulders = chunk.group.children.filter(node => node.name === 'Dune shoulder');
          assert.equal(shoulders.length, 1, 'the formations add no mesh');
          const { geometry, material } = shoulders[0], stacks = geometry.userData.stacks ?? [];
          assert.ok(!material.transparent && material.depthWrite && !material.map);
          const at = geometry.attributes.position, colors = geometry.attributes.color, index = geometry.index.array;
          const added = stacks.reduce((sum, row) => sum + row.faces, 0);
          assert.ok(added <= 2600, `${id}/${from}: ${added} added triangles`);
          chunk.update(0, 'low', false);
          for (const { firstFace } of stacks) assert.ok(firstFace * 3 >= geometry.drawRange.count, 'Low keeps the bare verge');
          chunk.update(0, 'medium', false);
          assert.equal(Math.min(index.length, geometry.drawRange.count), index.length);
          const middle = sample(id, (from + to) / 2).point;
          const near = roads.filter(({ p }) => Math.hypot(p[0] - middle[0], p[2] - middle[2]) < (to - from) / 2 + 100);
          for (const { firstFace, faces } of stacks) {
            const run = Array.from(index.slice(firstFace * 3, (firstFace + faces) * 3));
            const shades = new Set(run.map(v => colors.getX(v).toFixed(3)));
            assert.ok(shades.size >= 5, `${id}/${from}: a formation needs visible beds`);
            for (const v of run) {
              const gap = Math.min(...near.map(({ p, w }) => Math.hypot(p[0] - at.getX(v), p[2] - at.getZ(v)) - w));
              assert.ok(gap > 7, `${id}/${from}: stone ${gap.toFixed(2)} m from a road edge`);
            }
            const sand = v => {
              ray.ray.origin.set(at.getX(v), at.getY(v) + 150, at.getZ(v));
              return ray.intersectObjects(terrain.group.children, false)[0].point.y;
            };
            const floor = Math.min(...run.map(v => at.getY(v)));
            const foot = run.filter(v => at.getY(v) < floor + .02);
            assert.ok(foot.length >= 7 && foot.every(v => at.getY(v) < sand(v)), `${id}/${from}: a foot floats over the sand`);
            const top = run.reduce((a, b) => at.getY(a) > at.getY(b) ? a : b), high = at.getY(top) - sand(top);
            assert.ok(high > .8, `${id}/${from}: a formation is buried`);
            rocks++;
            if (high > 8) tall++;
          }
        } finally { chunk.dispose(); }
      }
      assert.ok(rocks >= length(id) / spacing, `${id}: ${rocks} formations`);
      assert.ok(tall >= pillars, `${id}: ${tall} tall pillars`);
    }
  } finally { terrain.dispose(); }
});

test('no Dune pillar is a turned column', () => {
  const scene = new Scene(), lopsided = [], tiers = [], rows = new Set();
  for (const id of ['dune-s-bends', 'winding-wadi', 'canyon-switchbacks']) {
    const chunk = createDuneTempestVisualChunk(scene, id, 0, length(id), length, sample, 'high');
    const { geometry } = chunk.group.children.find(node => node.name === 'Dune shoulder');
    const at = geometry.attributes.position;
    rows.add(geometry.userData.stacks.slice(0, 10).map(row => row.faces).join());
    for (const { firstFace, faces } of geometry.userData.stacks) {
      const run = Array.from(geometry.index.array.slice(firstFace * 3, (firstFace + faces) * 3), v => [at.getX(v), at.getY(v), at.getZ(v)]);
      const low = Math.min(...run.map(v => v[1])), high = Math.max(...run.map(v => v[1])) - low;
      if (high < 9) continue;
      const foot = run.filter(v => v[1] < low + .02), mid = k => foot.reduce((sum, v) => sum + v[k], 0) / foot.length;
      const [cx, cz] = [mid(0), mid(2)], uneven = [];
      // How far the outline reaches on opposite sides of the foot's middle, in eight views and three heights.
      for (let view = 0; view < 8; view++) for (const [from, to] of [[.1, .4], [.4, .7], [.7, 1.01]]) {
        const across = run.filter(v => (v[1] - low) / high >= from && (v[1] - low) / high < to)
          .map(v => (v[0] - cx) * Math.cos(view * Math.PI / 8) + (v[2] - cz) * Math.sin(view * Math.PI / 8));
        const right = Math.max(...across), left = -Math.min(...across);
        uneven.push(Math.abs(right - left) / (Math.abs(right) + Math.abs(left)));
      }
      lopsided.push(uneven.reduce((a, b) => a + b) / uneven.length);
      const widest = run.filter(v => (v[1] - low) / high > .3 && (v[1] - low) / high < .7)
        .reduce((a, b) => Math.hypot(a[0] - cx, a[2] - cz) > Math.hypot(b[0] - cx, b[2] - cz) ? a : b);
      tiers.push((widest[1] - low) / high);
    }
    chunk.dispose();
  }
  assert.ok(lopsided.length > 20);
  assert.equal(rows.size, 3, 'two roads carry the same row of stones');
  const median = [...lopsided].sort((a, b) => a - b)[lopsided.length >> 1];
  assert.ok(median > .15, `the outline is ${(median * 100).toFixed(1)} % uneven`);
  const spread = Math.max(...tiers) - Math.min(...tiers);
  assert.ok(spread > .2, `every pillar has its ledge at the same height (${spread.toFixed(2)})`);
});

test('a Dune pillar keeps its place and shape however the race splits the chunk', () => {
  const scene = new Scene(), id = 'winding-wadi';
  const read = (from, to) => {
    const chunk = createDuneTempestVisualChunk(scene, id, from, to, length, sample, 'high');
    const { geometry } = chunk.group.children.find(node => node.name === 'Dune shoulder');
    const at = geometry.attributes.position, rows = (geometry.userData.stacks ?? []).map(({ firstFace, faces }) =>
      Array.from(geometry.index.array.slice(firstFace * 3, (firstFace + faces) * 3), v => [at.getX(v), at.getY(v), at.getZ(v)]));
    chunk.dispose();
    return rows;
  };
  const whole = read(0, 800);
  assert.ok(whole.length > 4);
  assert.deepEqual([...read(0, 400), ...read(400, 800)], whole);
});

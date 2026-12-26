import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Raycaster, Vector3 } from 'three';
import { createVolcanicCrownChunk, VOLCANIC_CHUNK_METERS } from '../src/courses/volcanic-crown-scene.ts';
import { TRACK_PALETTES } from '../src/track-palettes.ts';
import { LAVA_FALL_HAZE } from '../src/courses/volcanic-lava-hillside.ts';
import { sampleVolcanicRoute, VOLCANIC_CROWN_EDGES, volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';

const RUNS = [['ground-4', 1440, 1592], ['ground-5', 0, 1200], ['ground-6', 240, 1860], ['ground-7', 180, 1020],
  ['ground-8', 120, 1654], ['ground-9', 0, 1380]];
const half = id => VOLCANIC_CROWN_EDGES.find(e => e.id === id).width / 2;
const vec = p => new Vector3(...p);
const part = (chunk, name) => chunk.group.getObjectByName(name);
const chunksOf = (edge, quality) => Array.from({ length: Math.ceil(volcanicEdgeLength(edge) / VOLCANIC_CHUNK_METERS) },
  (_, i) => createVolcanicCrownChunk(edge, i, quality));

test('beyond the lava river a dark hillside with lava falls stands in the normal chase view, in the draws it already had', () => {
  const ray = new Raycaster();
  for (const [edge, from, to] of RUNS) {
    // The view runs on into the next edge.
    const next = { 'ground-4': 'ground-5', 'ground-8': 'ground-9' }[edge];
    const chunks = [...chunksOf(edge, 'high'), ...(next ? chunksOf(next, 'high') : [])];
    try {
      const rock = chunks.map(c => part(c, 'basalt-road-foundation')), banks = chunks.map(c => part(c, 'right-terrain')), lava = chunks.map(c => part(c, 'lava-river'));
      let closed = 0, molten = 0, poses = 0;
      for (let s = from; s < to - 60; s += 60) {
        const f = sampleVolcanicRoute(edge, s), eye = vec(f.point).addScaledVector(vec(f.up), 2.5);
        const seen = { rock: 0, lava: 0 };
        for (let yaw = .5; yaw < 1.1; yaw += .02) for (const pitch of [-.05, 0, .05]) {
          ray.set(eye, vec(f.forward).multiplyScalar(Math.cos(yaw)).addScaledVector(vec(f.right), Math.sin(yaw))
            .addScaledVector(vec(f.up), pitch).normalize());
          ray.far = 260;
          const [hit] = ray.intersectObjects([...rock, ...banks, ...lava]);
          if (hit) seen[hit.object.name === 'lava-river' ? 'lava' : 'rock']++;
        }
        poses++; closed += seen.rock + seen.lava > 45 ? 1 : 0; molten += seen.lava > 2 ? 1 : 0;
      }
      assert.ok(closed >= poses * .85, `${edge}: ${closed} of ${poses} views closed by rock`);
      assert.ok(molten >= poses * .5, `${edge}: ${molten} of ${poses} views show lava above the kerb`);
      for (const c of chunks) for (const name of ['basalt-road-foundation', 'lava-river']) {
        assert.equal(c.group.children.filter(o => o.name === name).length, 1);
        assert.equal(part(c, name).material.transparent, false);
      }
    } finally { chunks.forEach(c => c.dispose()); }
  }
});

test('the hillside keeps clear of every road, branch and flight corridor and is the same on every tier', () => {
  const route = VOLCANIC_CROWN_EDGES.flatMap(e => Array.from({ length: Math.ceil(volcanicEdgeLength(e.id) / 8) },
    (_, i) => ({ p: sampleVolcanicRoute(e.id, i * 8).point, half: e.width / 2 })));
  let checked = 0;
  for (const [edge] of RUNS) for (const [i, high] of chunksOf(edge, 'high').entries()) {
    const low = createVolcanicCrownChunk(edge, i, 'low');
    try {
      for (const name of ['basalt-road-foundation', 'lava-river']) {
        const a = part(high, name).geometry, b = part(low, name).geometry, { hillside } = a.userData;
        assert.deepEqual(b.attributes.position.array, a.attributes.position.array, `${edge} ${i} ${name}`);
        if (!hillside) continue;
        assert.ok(a.index.count / 3 - hillside.index / 3 < 260, `${(a.index.count - hillside.index) / 3} triangles added`);
        for (let v = hillside.vertex; v < hillside.vertex + hillside.count; v++) {
          const [x, z] = [a.attributes.position.getX(v), a.attributes.position.getZ(v)];
          for (const { p, half: w } of route) assert.ok(Math.hypot(p[0] - x, p[2] - z) > w + 40, `${edge} chunk ${i} vertex ${v}`);
          checked++;
        }
      }
    } finally { high.dispose(); low.dispose(); }
  }
  assert.ok(checked > 1500);
});

test('neighbouring chunks and edges share the hillside seam', () => {
  const rows = [];
  for (const [edge] of RUNS) for (const [i, chunk] of chunksOf(edge, 'medium').entries()) {
    const g = part(chunk, 'basalt-road-foundation').geometry, { hillside } = g.userData;
    if (hillside) {
      const p = g.attributes.position, at = v => new Vector3().fromBufferAttribute(p, v), n = hillside.columns;
      rows.push({ id: `${edge}-${i}`, first: Array.from({ length: n }, (_, k) => at(hillside.vertex + k)),
        last: Array.from({ length: n }, (_, k) => at(hillside.vertex + hillside.count - n + k)), open: hillside.open });
    }
    chunk.dispose();
  }
  let seams = 0;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].open) continue;
    seams++;
    rows[i].first.forEach((v, k) => assert.ok(v.distanceTo(rows[i - 1].last[k]) < .01, `${rows[i - 1].id} to ${rows[i].id} column ${k}`));
  }
  assert.ok(seams > 15);
});

test('a fall fades into the fog of the track, like the rock under it', () => {
  const fog = new Color(TRACK_PALETTES['volcanic-crown'].fog).toArray().map(v => v.toFixed(4)).join(',');
  assert.ok(LAVA_FALL_HAZE.includes(`vec3(${fog})`), LAVA_FALL_HAZE);
});

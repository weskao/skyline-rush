import test from 'node:test';
import assert from 'node:assert/strict';
import { VOLCANIC_CROWN_EDGES, sampleVolcanicRoute, volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';

const EDGE = 'ground-2', HALF = VOLCANIC_CROWN_EDGES.find(e => e.id === EDGE).width / 2;
const lattice = (id, step) => {
  const length = volcanicEdgeLength(id), n = Math.ceil(length / step);
  return Array.from({ length: n + 1 }, (_, i) => ({ id, s: length * i / n, half: VOLCANIC_CROWN_EDGES.find(e => e.id === id).width / 2, ...sampleVolcanicRoute(id, length * i / n) }));
};
const main = lattice(EDGE, 1), routes = VOLCANIC_CROWN_EDGES.flatMap(e => lattice(e.id, 2));

/** The stones appended after the two edge vertices of every foundation row, in road coordinates. */
function stones(edge, chunk) {
  const slice = createVolcanicCrownChunk(edge, chunk, 'low');
  try {
    const bed = slice.group.getObjectByName('basalt-road-foundation'), p = bed.geometry.attributes.position;
    assert.equal(bed.material.transparent, false);
    assert.equal(bed.material.vertexColors, false);
    assert.equal(bed.geometry.attributes.uv.count, p.count);
    const rows = Math.ceil((Math.min(volcanicEdgeLength(edge), (chunk + 1) * 240) - chunk * 240) / 4), out = [];
    for (let i = (rows + 1) * 2; i < p.count; i += 8) out.push(Array.from({ length: 8 }, (_, k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]));
    return { out, meshes: slice.group.children.filter(o => o.isMesh).map(o => o.name), triangles: bed.geometry.index.count / 3 - rows * 2 };
  } finally { slice.dispose(); }
}
const flat2 = (f, [x, , z]) => (x - f.point[0]) ** 2 + (z - f.point[2]) ** 2;
const local = point => {
  let best, near = Infinity;
  for (const f of main) { const d = flat2(f, point); if (d < near) { near = d; best = f; } }
  const dot = axis => point.reduce((sum, v, k) => sum + (v - best.point[k]) * axis[k], 0);
  return { s: best.s + dot(best.forward), across: dot(best.right), up: dot(best.up) };
};

test('broken low basalt lines the bare climb to the steam gallery without reaching a lane or the flight corridor', () => {
  const sides = { '-1': [], 1: [] };
  for (let chunk = 0; chunk < 4; chunk++) {
    const { out, meshes, triangles } = stones(EDGE, chunk);
    assert.ok(out.length >= 6, `chunk ${chunk}: ${out.length} stones`);
    assert.ok(triangles === out.length * 10 && triangles <= 500, `chunk ${chunk}: ${triangles} triangles`);
    assert.deepEqual(meshes.filter(n => !n.startsWith('basalt-0')), ['physical-road', 'basalt-road-foundation', 'left-terrain', 'right-terrain', 'lava-river'], 'no new draw');
    for (const corners of out) {
      const seat = corners.map(local), side = Math.sign(seat[0].across);
      for (const { across, up } of seat) {
        assert.ok(across * side >= HALF + 3 && across * side <= HALF + 9, `${across} m from the centre line`);
        assert.ok(up <= 2.5, `${up} m above the road`);
      }
      assert.ok(seat.slice(0, 4).every(c => c.up < -1.9), 'planted below the foundation surface');
      const tight = corners.flatMap(point => routes.filter(r => flat2(r, point) < (r.half + 3) ** 2));
      assert.deepEqual(tight.map(r => `${r.id} @ ${r.s}`), [], 'clear of every route by 3 m');
      sides[side].push({ from: Math.min(...seat.map(c => c.s)), to: Math.max(...seat.map(c => c.s)), top: Math.max(...seat.map(c => c.up)) });
    }
  }
  for (const [side, first] of [[-1, 90], [1, 460]]) {
    const row = sides[side].sort((a, b) => a.from - b.from), runs = [];
    for (const stone of row) {
      const last = runs.at(-1);
      if (last && stone.from - last.to < 3) last.to = Math.max(last.to, stone.to); else runs.push({ ...stone });
    }
    assert.ok(runs.every(r => r.to - r.from <= 32), 'never a continuous wall');
    const filled = runs.reduce((sum, r) => sum + r.to - r.from, 0) / (row.at(-1).to - row[0].from);
    assert.ok(filled > .35 && filled < .75, `side ${side}: ${filled} of the edge is stone`);
    assert.ok(Math.max(...row.map(r => r.top)) - Math.min(...row.map(r => r.top)) > 1, 'uneven crests');
    for (let s = first; s < 930; s += 10) assert.ok(row.some(r => r.to > s && r.from < s + 60), `side ${side}: nothing ahead of ${s} m`);
  }
});

test('the stones stop before the shortcut landing and the gallery portal', () => {
  for (const [edge, chunk] of [['ground-1', 5], [EDGE, 4], [EDGE, 7], ['ground-3', 0]]) assert.equal(stones(edge, chunk).out.length, 0, `${edge} chunk ${chunk}`);
  assert.ok(stones(EDGE, 0).out.flat().every(point => local(point).s > 55));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { VOLCANIC_CROWN_EDGES, sampleVolcanicRoute, volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';

const EDGE = 'ground-2', halfOf = id => VOLCANIC_CROWN_EDGES.find(e => e.id === id).width / 2;
// Edges with nothing else beside the road: [edge, side, first, last] in edge metres.
const BANKS = [[EDGE, -1, 64, 945], [EDGE, 1, 430, 945], ['ground-3', 1, 40, 1400], ['ground-4', 1, 1380, 1580],
  ['ground-5', 1, 20, 1330], ['ground-7', 1, 200, 820], ['ground-8', 1, 60, 620], ['ground-8', 1, 1000, 1330],
  ['ground-9', 1, 880, 1230]];
const lattice = (id, step) => {
  const length = volcanicEdgeLength(id), n = Math.ceil(length / step);
  return Array.from({ length: n + 1 }, (_, i) => ({ id, s: length * i / n, half: halfOf(id), ...sampleVolcanicRoute(id, length * i / n) }));
};
const routes = VOLCANIC_CROWN_EDGES.flatMap(e => lattice(e.id, 2));

/** The stones appended after the two edge vertices of every foundation row and before the ground skirt. */
function stones(edge, chunk) {
  const slice = createVolcanicCrownChunk(edge, chunk, 'low');
  try {
    const bed = slice.group.getObjectByName('basalt-road-foundation'), p = bed.geometry.attributes.position, { skirt } = bed.geometry.userData;
    assert.equal(bed.material.transparent, false);
    assert.equal(bed.material.vertexColors, false);
    assert.equal(bed.geometry.attributes.uv.count, p.count);
    const rows = Math.ceil((Math.min(volcanicEdgeLength(edge), (chunk + 1) * 240) - chunk * 240) / 4), out = [];
    for (let i = (rows + 1) * 2; i < skirt.vertex; i += 8) out.push(Array.from({ length: 8 }, (_, k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]));
    return { out, meshes: slice.group.children.filter(o => o.isMesh).map(o => o.name), triangles: skirt.index / 3 - rows * 2 };
  } finally { slice.dispose(); }
}
const flat2 = (f, [x, , z]) => (x - f.point[0]) ** 2 + (z - f.point[2]) ** 2;
const lines = new Map();
const local = (edge, point) => {
  let best, near = Infinity;
  if (!lines.has(edge)) lines.set(edge, lattice(edge, 1));
  for (const f of lines.get(edge)) { const d = flat2(f, point); if (d < near) { near = d; best = f; } }
  const dot = axis => point.reduce((sum, v, k) => sum + (v - best.point[k]) * axis[k], 0);
  return { s: best.s + dot(best.forward), across: dot(best.right), up: dot(best.up) };
};

test('broken low basalt lines the bare road edges without reaching a lane or the flight corridor', () => {
  for (const edge of new Set(BANKS.map(bank => bank[0]))) {
    const half = halfOf(edge), banks = BANKS.filter(bank => bank[0] === edge), found = [];
    for (let chunk = 0; chunk * 240 < volcanicEdgeLength(edge); chunk++) {
      const { out, meshes, triangles } = stones(edge, chunk);
      const dressed = banks.reduce((sum, [, , a, b]) => sum + Math.max(0, Math.min(b, (chunk + 1) * 240) - Math.max(a, chunk * 240)), 0);
      if (dressed > 100) assert.ok(out.length >= 6, `${edge} chunk ${chunk}: ${out.length} stones`);
      assert.ok(triangles === out.length * 10 && triangles <= 500, `${edge} chunk ${chunk}: ${triangles} triangles`);
      assert.equal(meshes.filter(n => n === 'basalt-road-foundation').length, 1, 'no new draw');
      assert.ok(!meshes.some(n => /stone|kerb/.test(n)), 'no new draw');
      for (const corners of out) {
        const seat = corners.map(point => local(edge, point)), side = Math.sign(seat[0].across);
        for (const { across, up } of seat) {
          assert.ok(across * side >= half + 3 && across * side <= half + 9, `${edge}: ${across} m from the centre line`);
          assert.ok(up <= 2.5, `${edge}: ${up} m above the road`);
        }
        assert.ok(seat.slice(0, 4).every(c => c.up < -1.9), 'planted below the foundation surface');
        const tight = corners.flatMap(point => routes.filter(r => flat2(r, point) < (r.half + 3) ** 2));
        assert.deepEqual(tight.map(r => `${r.id} @ ${r.s}`), [], `${edge}: clear of every route by 3 m`);
        const from = Math.min(...seat.map(c => c.s)), to = Math.max(...seat.map(c => c.s));
        assert.ok(banks.some(([, s, a, b]) => s === side && from > a - 2 && to < b + 25), `${edge}: a stone at ${from} on side ${side}`);
        found.push({ side, from, to, top: Math.max(...seat.map(c => c.up)) });
      }
    }
    for (const [, side, first, last] of banks) {
      const row = found.filter(r => r.side === side && r.from > first - 2 && r.to < last + 25).sort((a, b) => a.from - b.from), runs = [];
      for (const stone of row) {
        const end = runs.at(-1);
        if (end && stone.from - end.to < 3) end.to = Math.max(end.to, stone.to); else runs.push({ ...stone });
      }
      assert.ok(runs.every(r => r.to - r.from <= 32), 'never a continuous wall');
      const filled = runs.reduce((sum, r) => sum + r.to - r.from, 0) / (row.at(-1).to - row[0].from);
      assert.ok(filled > .35 && filled < .75, `${edge} side ${side}: ${filled} of the edge is stone`);
      assert.ok(Math.max(...row.map(r => r.top)) - Math.min(...row.map(r => r.top)) > 1, 'uneven crests');
      for (let s = first + 30; s < last - 20; s += 10) assert.ok(row.some(r => r.to > s && r.from < s + 60), `${edge} side ${side}: nothing ahead of ${s} m`);
    }
  }
});

test('the stones stop before the shortcut landing and the gallery portal', () => {
  for (const [edge, chunk] of [['ground-1', 5], [EDGE, 4], [EDGE, 7], ['ground-4', 0], ['ground-6', 4], ['ground-9', 0]]) assert.equal(stones(edge, chunk).out.length, 0, `${edge} chunk ${chunk}`);
  assert.ok(stones(EDGE, 0).out.flat().every(point => local(EDGE, point).s > 55));
});

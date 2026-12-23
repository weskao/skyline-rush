import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

const banks = chunk => chunk.group.children.filter(n => n.name === 'monsoon-jungle-river-valley-terrain');
const local = (g, i, { point, right, forward }) => {
  const p = g.attributes.position, x = p.getX(i) - point[0], z = p.getZ(i) - point[2];
  return { lateral: x * right[0] + z * right[2], along: x * forward[0] + z * forward[2], y: p.getY(i) };
};
const rows = (from, to, quality, key) => {
  const chunk = createMonsoonRuinsChunk({ from, to, quality });
  const found = banks(chunk).flatMap(({ geometry: g }) => [g.userData[key] ?? []].flat().map(row => ({ row, g })));
  return { chunk, found };
};

test('fallen carved slabs lean beside the entry road, inside the existing bank batch', () => {
  const stations = [];
  for (let from = 0; from < 2880; from += 240) {
    const { chunk, found } = rows(from, from + 240, 'high', 'entrySlabs');
    const low = rows(from, from + 240, 'low', 'entrySlabs');
    try {
      assert.equal(low.found.length, 0, 'Low keeps its present bank');
      assert.equal(banks(chunk).length, 2, 'no extra terrain draw');
      const trunk = chunk.group.children.find(n => n.name === 'monsoon-mixed-rainforest-canopy');
      for (const { row, g } of found) {
        stations.push(row.station);
        assert.ok(row.faces >= 200 && row.faces <= 340, `${row.station}: ${row.faces} triangles`);
        assert.ok(row.firstFace * 3 >= g.userData.accentFirstIndex, 'distant banks skip the slabs');
        const f = sampleMonsoonRoute('ground', row.station), points = [];
        for (let i = row.firstVertex; i < row.firstVertex + row.vertices; i++) points.push(local(g, i, f));
        const near = Math.min(...points.map(p => Math.abs(p.lateral))), far = Math.max(...points.map(p => Math.abs(p.lateral)));
        assert.ok(near > 17.25 && far < 30, `${row.station}: ${near.toFixed(2)}–${far.toFixed(2)} m from the centre line`);
        const slab = points.slice(0, row.slabVertices), ys = slab.map(p => p.y - f.point[1]);
        assert.ok(Math.max(...ys) > 5 && Math.max(...ys) < 9, `${row.station}: stands ${Math.max(...ys).toFixed(1)} m over the road`);
        // One end is in the ground and the other end is held up: a fallen lintel, not a wall.
        const low = slab.reduce((a, b) => a.y < b.y ? a : b);
        assert.ok(low.y < monsoonTerrainHeight(row.station + low.along, low.lateral), `${row.station}: its low end is bedded`);
        const m = new Matrix4(), p = new Vector3();
        for (let i = 0; i < trunk.count; i++) {
          trunk.getMatrixAt(i, m); p.setFromMatrixPosition(m);
          const x = p.x - f.point[0], z = p.z - f.point[2];
          const t = [x * f.right[0] + z * f.right[2], x * f.forward[0] + z * f.forward[2]];
          for (const q of points) assert.ok(Math.hypot(q.lateral - t[0], q.along - t[1]) > 2.4, `${row.station}: clear of trunk ${i}`);
        }
      }
    } finally { chunk.dispose(); low.chunk.dispose(); }
  }
  assert.deepEqual(stations.sort((a, b) => a - b), [88, 164, 448, 776, 1096, 1360, 1668, 2096, 2412]);
});

test('the slabs do not move with the streaming window', () => {
  const take = (from, to) => {
    const { chunk, found } = rows(from, to, 'medium', 'entrySlabs');
    const xyz = found.filter(({ row }) => row.station === 448)
      .map(({ row, g }) => [...g.attributes.position.array.slice(row.firstVertex * 3, (row.firstVertex + row.vertices) * 3)]);
    chunk.dispose();
    return xyz;
  };
  const a = take(240, 480);
  assert.equal(a.length, 1); assert.deepEqual(a, take(400, 640));
});

test('the entry fig spreads thick round roots to the road side without touching the shoulder', () => {
  const { chunk, found } = rows(480, 720, 'high', 'entryFigRunners');
  const low = rows(480, 720, 'low', 'entryFigRunners');
  try {
    assert.equal(low.found.length, 0); assert.equal(found.length, 1);
    const { row, g } = found[0], f = sampleMonsoonRoute('ground', row.station);
    assert.ok(row.faces >= 150 && row.faces <= 420, `${row.faces} triangles`);
    assert.ok(row.firstFace * 3 >= g.userData.accentFirstIndex);
    let near = 99, reach = 0, top = 0;
    for (let i = row.firstVertex; i < row.firstVertex + row.vertices; i++) {
      const p = local(g, i, f);
      near = Math.min(near, p.lateral); reach = Math.max(reach, Math.abs(p.along));
      top = Math.max(top, p.y - monsoonTerrainHeight(row.station, 25));
    }
    assert.ok(near > 17.25 && near < 18.6, `nearest root ${near.toFixed(2)} m`);
    assert.ok(reach > 8 && top > 5, `spreads ${reach.toFixed(1)} m, climbs ${top.toFixed(1)} m`);
  } finally { chunk.dispose(); low.chunk.dispose(); }
});

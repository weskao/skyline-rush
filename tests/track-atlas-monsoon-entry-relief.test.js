import assert from 'node:assert/strict';
import test from 'node:test';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

const banks = chunk => chunk.group.children.filter(n => n.name === 'monsoon-jungle-river-valley-terrain');
const engraved = [368, 736, 1104, 1564, 2208];
const across = (p, i, { point, right }) => (p.getX(i) - point[0]) * right[0] + (p.getZ(i) - point[2]) * right[2];

test('every entry ruin without an engraved lintel carries a raised carving in the existing bank batch', () => {
  const found = [];
  for (let from = 0; from < 2880; from += 240) {
    const chunk = createMonsoonRuinsChunk({ from, to: from + 240, quality: 'medium' });
    const low = createMonsoonRuinsChunk({ from, to: from + 240, quality: 'low' });
    try {
      assert.ok(banks(low).every(b => !b.geometry.userData.entryRelief), 'Low keeps its plain stones');
      assert.equal(banks(chunk).length, 2, 'no extra terrain draw');
      assert.equal(new Set(banks(chunk).map(b => b.material)).size, 1);
      for (const { geometry: g } of banks(chunk)) for (const row of g.userData.entryRelief ?? []) {
        found.push(row.station);
        assert.ok(row.faces >= 60 && row.faces <= 110, `${row.station}: ${row.faces} triangles`);
        assert.ok(row.firstFace * 3 >= g.userData.accentFirstIndex, 'distant banks skip the carving');
        const f = sampleMonsoonRoute('ground', row.station), p = g.attributes.position, n = g.attributes.normal;
        const side = Math.sign(across(p, row.firstVertex, f));
        let facing = 0;
        for (let i = row.firstVertex; i < row.firstVertex + row.vertices; i++) {
          const d = Math.abs(across(p, i, f));
          assert.ok(d > 19.5 && d < 26, `${row.station}: ${d.toFixed(1)} m from the centre line`);
          if ((n.getX(i) * f.right[0] + n.getZ(i) * f.right[2]) * side < -.9) facing++;
        }
        assert.ok(facing >= 32, `${row.station}: the carved faces look at the road (${facing})`);
      }
    } finally { chunk.dispose(); low.dispose(); }
  }
  const stations = Array.from({ length: 27 }, (_, i) => 184 + i * 92).filter(s => !engraved.includes(s));
  assert.deepEqual(found.sort((a, b) => a - b), stations);
});

test('the carving stands on the drawn stone and does not move with the streaming window', () => {
  const take = (from, to) => {
    const chunk = createMonsoonRuinsChunk({ from, to, quality: 'high' });
    const rows = banks(chunk).flatMap(({ geometry: g }) => (g.userData.entryRelief ?? []).map(r => ({
      station: r.station,
      xyz: [...g.attributes.position.array.slice(r.firstVertex * 3, (r.firstVertex + r.vertices) * 3)],
    })));
    chunk.dispose();
    return rows.sort((a, b) => a.station - b.station);
  };
  const whole = take(180, 420), late = take(270, 510);
  assert.deepEqual(whole.map(r => r.station), [184, 276]);
  assert.deepEqual(whole[1], late.find(r => r.station === 276));
});

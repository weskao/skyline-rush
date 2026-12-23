import assert from 'node:assert/strict';
import test from 'node:test';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

const EDGE = 184.5;
const right = (from, quality) => {
  const chunk = createMonsoonRuinsChunk({ from, to: from + 240, quality });
  const banks = chunk.group.children.filter(n => n.name === 'monsoon-jungle-river-valley-terrain');
  return { chunk, banks, bank: banks[1] };
};
const edgeAt = s => { const f = sampleMonsoonRoute('ground', s); return [f.point[0] + f.right[0] * EDGE, monsoonTerrainHeight(s, EDGE), f.point[2] + f.right[2] * EDGE]; };

test('the far bank of the upper leg is closed downward where the lower bend looks under it', () => {
  for (let from = 4560; from < 6000; from += 240) {
    const { chunk, banks, bank } = right(from, 'high'), low = right(from, 'low');
    try {
      const g = bank.geometry, skirt = g.userData.bankSkirt, p = g.attributes.position;
      assert.ok(skirt, `${from}: the hanging edge is closed`);
      assert.equal(banks.length, 2, 'no extra terrain draw');
      assert.equal(low.bank.geometry.userData.bankSkirt, undefined, 'Low keeps its present bank');
      assert.ok(skirt.faces <= 64, `${from}: ${skirt.faces} triangles`);
      // It is seen from 1 km away, so the cut for distant chunks must keep it.
      assert.ok((skirt.firstFace + skirt.faces) * 3 <= (g.userData.accentFirstIndex ?? Infinity));
      const verts = Array.from({ length: skirt.vertices }, (_, i) => [0, 1, 2].map(k => p.array[(skirt.firstVertex + i) * 3 + k]));
      for (let s = Math.max(from, 4890); s <= from + 240; s += 30) {
        const [x, y, z] = edgeAt(s), near = verts.filter(v => Math.hypot(v[0] - x, v[2] - z) < 14);
        assert.ok(near.some(v => Math.hypot(v[0] - x, v[1] - y, v[2] - z) < .01), `${s}: starts on the drawn edge`);
        assert.ok(y - Math.min(...near.map(v => v[1])) > 100, `${s}: reaches below the sight line`);
      }
      const tones = new Set(verts.map((_, i) => g.attributes.color.getY(skirt.firstVertex + i).toFixed(2)));
      assert.ok(tones.size >= 6, `${from}: broken rock tones, not one flat wall (${tones.size})`);
    } finally { chunk.dispose(); low.chunk.dispose(); }
  }
  for (const from of [4320, 6000]) { const { chunk, bank } = right(from, 'high'); assert.equal(bank.geometry.userData.bankSkirt, undefined); chunk.dispose(); }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { NEON_CHUNK_METRES, neonChunkPlan, neonChunkWindow } from '../src/neon-scenery-plan.ts';

const rowsAt = metres => {
  const chunk = Math.floor(metres / NEON_CHUNK_METRES);
  return neonChunkPlan(chunk).filter(row => Math.abs(metres - (chunk * NEON_CHUNK_METRES + row.along)) < .001
    && row.offset >= -360 && row.offset <= 360 && Math.abs(row.offset) >= 299
    && /^tower_glass_[ab]$/.test(row.piece));
};

test('the near canal row leaves the left skyline intact and eases the right bank by the arch', () => {
  for (const [metres, rightFactor] of [[6010, 1], [6460, .74], [6730, .74]]) {
    const row = rowsAt(metres);
    assert.equal(row.length, 2);
    for (const { offset, scale } of row) {
      const k = (metres - 6010) / 90 + Number(offset > 0);
      const unmodifiedScale = 1.4 + k * 3 % 7 * .1;
      assert.ok(Math.abs(scale - unmodifiedScale * (offset > 0 ? rightFactor : 1)) < 1e-10);
    }
  }
  const endRight = rowsAt(7000).find(row => row.offset > 0);
  const k = (7000 - 6010) / 90 + 1;
  assert.ok(endRight.scale > .87 * (1.4 + k * 3 % 7 * .1));
  assert.equal(neonChunkWindow(6400, 'low'), null);
});

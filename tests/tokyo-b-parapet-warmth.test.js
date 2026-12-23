import assert from 'node:assert/strict';
import test from 'node:test';
import { TOKYO_B_LAMPS } from '../src/tokyo-b-pavement-pool.ts';
import { tokyoShortcutMeshes } from '../src/tokyo-shortcut-road.ts';
import { TOKYO_SHORTCUTS, tokyoShortcutFrame } from '../src/tokyo-shortcuts.ts';

const [A, B] = tokyoShortcutMeshes(), branch = TOKYO_SHORTCUTS[1], SEGMENTS = 144;
const frameAt = segment => tokyoShortcutFrame(branch, branch.from + (branch.to - branch.from) * segment / SEGMENTS);
const warmth = (mesh, i) => mesh.colors[i] - mesh.colors[i + 2]; // red over blue; plain concrete is below 0

/** Red over blue on the inner parapet face (offset 5.18 m) at a segment and side, from the drawn corners. */
function wall(segment, side) {
  const { point, right } = frameAt(segment), x = point.x + right[0] * 5.18 * side, z = point.z + right[2] * 5.18 * side;
  let found;
  for (let i = 0; i < B.vertices.length; i += 3) {
    const height = B.vertices[i + 1] - point.y;
    if (Math.hypot(B.vertices[i] - x, B.vertices[i + 2] - z) < .05 && height > .06 && height < 1.001) found = Math.max(found ?? -1, warmth(B, i));
  }
  return found;
}

test('the parapet behind every lamp on B is lit warm and falls back to plain concrete between lamps', () => {
  const { first, last, every, back } = TOKYO_B_LAMPS;
  let dark = 0, lamps = 0;
  for (let i = first; i <= last; i += every) {
    for (const side of [-1, 1]) {
      lamps++;
      const lit = wall(i - back, side) ?? -1;
      if (!(lit > .15)) { dark++; continue; }
      assert.ok(wall(i, side) > 0 && wall(i, side) < lit, `segment ${i}: the light fades along the wall`);
      if (i < last) assert.ok(wall(i + 1, side) < 0, `segment ${i + 1}: plain concrete between two lamps`);
    }
  }
  assert.equal(dark, 0, `${dark} of ${lamps} lamps leave the wall behind them unlit`);
});

test('the lamp light stays on the parapet: not on the driving lane, the asphalt or shortcut A', () => {
  const asphalt = new Set(B.indices.slice(0, B.baseCount));
  for (const i of asphalt) assert.ok(warmth(B, i * 3) < 0, 'asphalt keeps its own colour');
  const brightest = Math.max(...B.colors);
  assert.ok(brightest <= 1, `no wall colour (${brightest}) outshines the lamps`);
  const warmA = new Set();
  for (let i = 0; i < A.colors.length; i += 3) if (warmth(A, i) > 0) warmA.add(A.colors.slice(i, i + 3).join());
  assert.deepEqual([...warmA], ['0.9,0.48,0.13'], 'A has its amber edge line and no other warm colour');
});

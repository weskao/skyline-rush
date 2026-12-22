import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial } from 'three';
import { ROAD_UV_METRES } from '../src/geometry.ts';
import { createTokyoShortcutRoad } from '../src/tokyo-shortcut-road.ts';
import { TOKYO_BRANCH_LANE, TOKYO_SHORTCUTS } from '../src/tokyo-shortcuts.ts';

const HALF = 12, ASPHALT = 4.32, SEGMENTS = 144;
// World Tour's main ribbon: u spans the road's width, v follows the station.
const mainUv = (station, offset) => [(TOKYO_BRANCH_LANE + offset + HALF) / (2 * HALF), station / ROAD_UV_METRES];
const phase = d => Math.abs(d - Math.round(d));

/** Asphalt quads as the renderer draws them: four corners each, near left, near right, far left, far right. */
function asphaltQuads(mesh) {
  const { index, groups, attributes: { position, uv } } = mesh.geometry;
  const quads = [];
  for (let k = 0; k < groups[0].count; k += 6) {
    const first = index.getX(k);
    quads.push([0, 1, 2, 3].map(c => ({
      p: [position.getX(first + c), position.getY(first + c), position.getZ(first + c)],
      uv: [uv.getX(first + c), uv.getY(first + c)],
    })));
  }
  return quads;
}

test('shortcut asphalt carries the main road grain and puddles across both joins', () => {
  const pavement = new MeshStandardMaterial(), road = createTokyoShortcutRoad(pavement);
  try {
    TOKYO_SHORTCUTS.forEach((branch, b) => {
      const quads = asphaltQuads(road.group.children[b]);
      assert.equal(quads.length, SEGMENTS);
      for (const [station, corners] of [[branch.from, quads[0].slice(0, 2)], [branch.to, quads.at(-1).slice(2)]]) {
        corners.forEach((corner, side) => {
          const want = mainUv(station, side ? ASPHALT : -ASPHALT);
          for (const axis of [0, 1]) assert.ok(phase(corner.uv[axis] - want[axis]) < .002,
            `${branch.id} at ${station} m: uv ${corner.uv.map(v => v.toFixed(3))} is out of phase with the main road ${want.map(v => v.toFixed(3))}`);
        });
      }
      const cuts = [];
      quads.forEach((quad, i) => {
        // One texture repeat stays about 24 m in both directions: no stretched grain.
        for (const [from, to] of [[0, 1], [0, 2]]) {
          const metres = Math.hypot(...quad[from].p.map((v, axis) => v - quad[to].p[axis]));
          const repeat = Math.hypot(quad[from].uv[0] - quad[to].uv[0], quad[from].uv[1] - quad[to].uv[1]) * ROAD_UV_METRES;
          assert.ok(Math.abs(repeat / metres - 1) < .03, `${branch.id} segment ${i + 1}: ${metres.toFixed(2)} m shows ${repeat.toFixed(2)} m of texture`);
        }
        const next = quads[i + 1];
        if (next && [0, 1].some(side => [0, 1].some(axis => phase(quad[2 + side].uv[axis] - next[side].uv[axis]) > .002))) cuts.push(i + 1);
      });
      // A phase change is only allowed under B's steel expansion joints.
      assert.deepEqual(cuts, branch.id === 'B' ? [18, 102] : []);
    });
  } finally { road.dispose(); pavement.dispose(); }
});

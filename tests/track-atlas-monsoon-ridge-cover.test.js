import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Raycaster, Vector3 } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

const LEAF = 1.9;
const near = (edge, point, from, to) => {
  let best = Infinity;
  for (let s = from; s <= to; s += 1) {
    const { point: p } = sampleMonsoonRoute(edge, s);
    best = Math.min(best, Math.hypot(point.x - p[0], point.z - p[2]));
  }
  return best;
};

test('the ridge carries near-verge ferns between the canopy fork and the last wall, clear of both roads', () => {
  const matrix = new Matrix4(), root = new Vector3(), scale = new Vector3();
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 60);
  for (const from of [9360, 9600, 9840, 10320, 10560, 12000]) {
    const chunk = createMonsoonRuinsChunk({ from, to: from + 240, quality: 'high' });
    try {
      const batches = [], banks = [];
      chunk.group.traverse(node => {
        if (node.name === 'monsoon-wind-swaying-fern') batches.push(node);
        if (node.name === 'monsoon-jungle-river-valley-terrain') banks.push(node);
      });
      assert.equal(batches.length, 1, 'no added draw');
      const [ferns] = batches;
      assert.equal(ferns.count, 20, `${from} m: ${ferns.count} ferns`);
      chunk.update(0, true, 'high');
      chunk.group.updateMatrixWorld(true);
      let close = 0;
      for (let i = 0; i < ferns.count; i++) {
        ferns.getMatrixAt(i, matrix);
        root.setFromMatrixPosition(matrix);
        scale.setFromMatrixScale(matrix);
        if (scale.y < 2) continue;
        const reach = LEAF * scale.x, at = `${from} m fern ${i}`;
        const road = near('ground', root, from - 60, from + 300);
        if (road < 19.5) close++;
        assert.ok(road - reach > 13.5, `${at} leans over the road`);
        if (from < 10400) assert.ok(near('canopy-ruins', root, 9200, 10400) - reach > 8.5, `${at} is inside the canopy deck`);
        ray.ray.origin.copy(root).y += 30;
        const ground = ray.intersectObjects(banks, false)[0]?.point.y;
        assert.ok(Number.isFinite(ground) && root.y <= ground + .015, `${at} floats`);
      }
      assert.ok(close >= 8, `${from} m: ${close} ferns beside the verge`);
      chunk.update(3, false, 'low');
      assert.equal(ferns.count, 12, 'Low keeps its original ferns');
    } finally { chunk.dispose(); }
  }
});

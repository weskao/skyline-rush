import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, MeshStandardMaterial } from 'three';
import { addSkyfallCurvedCliff } from '../src/courses/skyfall-curved-cliff.ts';

test('Skyfall descent moss leaves dark rock gaps and narrows down the cliff', () => {
  const group = new Group(), material = new MeshStandardMaterial({ vertexColors: true });
  addSkyfallCurvedCliff(group, 'descent', 840, 1260, material);
  const [cliff] = group.children;
  try {
    assert.equal(group.children.length, 1);
    assert.equal(cliff.material, material);
    const color = cliff.geometry.getAttribute('color');
    const olive = (station, row) => {
      const i = ((station - 882) / 7) * 10 + row;
      return color.getY(i) - color.getX(i);
    };
    for (const s of [952, 1008, 1064, 1127, 1183]) {
      assert.ok(olive(s, 3) > 0.016, `missing separate moss drape near ${s}`);
    }
    for (const s of [931, 980, 1036, 1092, 1162, 1218]) {
      assert.ok(Math.abs(olive(s, 3)) < 0.002, `bare rock gap filled near ${s}`);
    }
    for (const s of [959, 1015, 1071, 1134, 1190]) {
      assert.ok(olive(s, 3) - Math.max(olive(s, 4), olive(s, 5)) > 0.004,
        `moss should taper as it reaches the lower rock at ${s}`);
    }
  } finally {
    cliff.geometry.dispose();
    material.dispose();
  }
});

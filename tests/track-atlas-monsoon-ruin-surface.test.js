import test from 'node:test';
import assert from 'node:assert/strict';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

function inspect(landmark, part, centre) {
  const first = createMonsoonRuinsChunk({ from: centre - 60, to: centre + 110 });
  const second = createMonsoonRuinsChunk({ from: centre - 45, to: centre + 80 });
  try {
    const root = first.group.getObjectByName(landmark);
    const parts = root.children.filter(mesh => mesh.name === part);
    assert.ok(parts.length >= 3);
    let baseline = null;
    for (const mesh of parts) {
      const attr = mesh.geometry.getAttribute('color');
      const positions = mesh.geometry.getAttribute('position');
      const norm = mesh.geometry.getAttribute('normal');
      assert.equal(mesh.material.vertexColors, true);
      assert.equal(attr.count, positions.count);
      assert.equal(mesh.material.transparent, false);
      assert.ok(mesh.geometry.index.count / 3 <= 108, 'low vertex count');
      let wet = 0, lichen = 0;
      for (let i = 0; i < attr.count; i++) {
        const [r, g, b] = [attr.getX(i), attr.getY(i), attr.getZ(i)];
        assert.ok(r >= .40 && g >= .40 && b >= .40 && r <= 1 && g <= 1 && b <= 1);
        if (positions.getY(i) < 0 && norm.getY(i) <= 0 && g < .75) wet++;
        if (norm.getY(i) > .8 && g > r + .12 && g > b + .12) lichen++;
      }
      assert.ok(wet && lichen, 'moss facing upward and wet streaks toward the ground');
      if (!baseline) baseline = attr.array;
    }
    assert.deepEqual(baseline, second.group.getObjectByName(part).geometry.getAttribute('color').array,
      're-streaming a chunk at a different window does not reseed landmarks');
    const roadway = first.group.getObjectByName('monsoon-course-mud-road');
    assert.equal(roadway.material.vertexColors, false);
    assert.equal(roadway.geometry.getAttribute('color'), undefined);
  } finally {
    first.dispose(); second.dispose();
  }
}

test('ruin sanctuary and plunge ledges carry deterministic baked stone patina rather than overlays', () => {
  inspect('monsoon-colossal-guardian-temple', 'moss-covered stepped sanctuary', 5300);
  inspect('monsoon-river-gorge-triple-waterfall', 'waterfall basalt ledge', 6740);
});

test('vertex-colored materials are never bound to a Monsoon mesh without matching vertex colors', () => {
  for (const options of [
    { from: 5200, to: 5400 },
    { from: 6650, to: 6830 },
    { from: 6900, to: 7040, edgeId: 'waterfall-skybridge' },
    { from: 3150, to: 3300, edgeId: 'river-ford' },
  ]) {
    const chunk = createMonsoonRuinsChunk(options);
    try {
      chunk.group.traverse(node => {
        if (!node.isMesh) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        if (!materials.some(material => material.vertexColors)) return;
        const color = node.geometry.getAttribute('color');
        assert.equal(color?.count, node.geometry.getAttribute('position').count, node.name);
      });
    } finally {
      chunk.dispose();
    }
  }
});

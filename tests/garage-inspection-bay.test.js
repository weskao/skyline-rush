import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGarageInspectionBay } from '../src/garage-inspection-bay.ts';

test('inspection workshop keeps walls behind the car and reuses bounded instancing', () => {
  const workshop = createGarageInspectionBay();
  const { root } = workshop;
  assert.equal(root.visible, false);
  assert.equal(root.children.length, 4);
  const all = root.children.flatMap(wall => wall.children);
  assert.ok(all.every(batch => batch.isInstancedMesh && batch.geometry === all[0].geometry));
  assert.equal(new Set(all.map(batch => batch.material)).size, 2);
  for (let i = 0; i < 32; i++) {
    const yaw = i * Math.PI / 16;
    workshop.show(true, yaw);
    const visible = root.children.filter(wall => wall.visible);
    assert.ok(visible.length >= 1 && visible.length <= 2);
    for (const wall of visible) assert.ok(wall.position.x * Math.sin(yaw) + wall.position.z * Math.cos(yaw) < 0);
  }
  workshop.show(false, 0);
  assert.equal(root.visible, false);
  workshop.dispose();
  assert.equal(root.children.length, 0);
});

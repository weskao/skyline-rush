import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3 } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

test('guardian carving is supported by a rear stone wall without hiding the relief or changing Low', () => {
  const chunk = createMonsoonRuinsChunk({ from: 5280, to: 5520, quality: 'medium' });
  try {
    const root = chunk.group.getObjectByName('monsoon-colossal-guardian-temple');
    const relief = root.getObjectByName('colossal-ancient-guardian-face');
    const wall = root.getObjectByName('guardian fractured backing');
    assert.ok(wall?.isMesh, 'connect the carved face to the sanctuary');
    const p = wall.geometry.attributes.position, c = wall.geometry.attributes.color;
    assert.equal(p.count, c.count);
    assert.ok(wall.geometry.index.count / 3 <= 120);
    assert.ok(wall.material.depthWrite && !wall.material.transparent);
    const box = new Box3().setFromObject(wall), sculpture = new Box3().setFromObject(relief);
    assert.ok(box.min.y < sculpture.min.y - 15, 'rest on the existing upper stairs, not midair');
    assert.ok(box.max.y >= sculpture.max.y - 8);
    assert.ok(box.max.z <= sculpture.max.z - 5, 'empty space remains in front of the carving');
    chunk.update(0, true, 'low');
    assert.equal(wall.visible, false);
    chunk.update(0, true, 'high');
    assert.equal(wall.visible, true);
  } finally { chunk.dispose(); }
});

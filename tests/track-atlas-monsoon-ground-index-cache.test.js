import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, Scene } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { createMonsoonRuinsRaceScene } from '../src/monsoon-ruins-race-scene.ts';

function groundIndices(group) {
  const entries = [];
  group.traverse(mesh => {
    if (!(mesh instanceof Mesh) || !/^(monsoon-course-mud-road|monsoon-running-river|monsoon-jungle-river-valley-terrain)$/.test(mesh.name)) return;
    entries.push({ geometry: mesh.geometry, index: mesh.geometry.index });
  });
  return entries;
}

test('Monsoon sibling chunks share only byte-identical road and bank indices in one race', () => {
  const scene = new Scene(), race = createMonsoonRuinsRaceScene(scene);
  const detached = createMonsoonRuinsChunk({ from: 0, to: 240, quality: 'medium' });
  try {
    const entries = groundIndices(race.group);
    const buckets = new Map();
    for (const { index } of entries) {
      assert.ok(index);
      const array = index.array;
      const key = array.constructor.name + ':' + Buffer.from(array.buffer, array.byteOffset, array.byteLength).toString('base64');
      const first = buckets.get(key);
      if (first) assert.equal(index, first, 'equal index bytes should reuse the same upload');
      else buckets.set(key, index);
    }
    assert.ok(entries.length > 180 && buckets.size < 60, 'large repeated authored chunk grids are covered');
    assert.equal(new Set(entries.map(item => item.geometry)).size, entries.length);
    assert.equal(new Set(entries.map(item => item.geometry.attributes.position)).size, entries.length);
    for (const { index } of groundIndices(detached.group)) assert.ok(![...buckets.values()].includes(index));
    race.update(3200, 3, false, 'high');
    const active = groundIndices(race.group);
    assert.deepEqual(active, entries, 'tier, distance and time must not replace static tables');
  } finally {
    race.dispose();
    detached.dispose();
  }
});

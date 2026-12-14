import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { duneRockBeddingMask } from '../src/courses/dune-descent-strata.ts';

test('Dune blends the right descent shelf into the original sandstone mask', () => {
  const surface = duneRockBeddingMask(0, 0, 436, 24, -2440);
  const toe = duneRockBeddingMask(0, 0, 436, 16, -2440);
  assert.ok(surface > 120 && surface < 140);
  assert.ok(toe > 0 && toe < surface);
  for (const [x, y, z] of [[408, 24, -2440], [456, 24, -2440], [436, 13, -2440],
    [436, 40, -2440], [436, 24, -2490], [436, 24, -2386]]) {
    assert.equal(duneRockBeddingMask(0, 0, x, y, z), 0);
  }
  assert.equal(duneRockBeddingMask(1, 0, 436, 24, -2440), 255);
  assert.equal(duneRockBeddingMask(0, 1, 436, 24, -2440), duneRockBeddingMask(0, 1));
});

test('Dune applies the shelf to existing terrain vertices in the shared mask channel', () => {
  const terrain = createDuneTerrain();
  const tile = terrain.group.children.find(({ position }) => position.x === 480 && position.z === -2400);
  assert.ok(tile, 'descent shelf terrain tile exists');
  const { position, duneDescentStrata: mask } = tile.geometry.attributes;
  assert.equal(mask.count, position.count);
  let visible = 0;
  for (let i = 0; i < position.count; i++) {
    const x = tile.position.x + position.getX(i), y = tile.position.y + position.getY(i);
    const z = tile.position.z + position.getZ(i);
    const floor = duneRockBeddingMask(0, 0, x, y, z);
    if (floor > 60) {
      assert.ok(mask.array[i] >= floor);
      visible++;
    }
  }
  assert.ok(visible > 0, 'covers the actual bank, not only an isolated function');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';

test('all Dune sand tiles share an immutable index and UV grid while retaining their shaped surfaces', () => {
  const terrain = createDuneTerrain();
  try {
    const tiles = terrain.group.children.filter(child => child.name === 'Dune sand terrain');
    assert.equal(tiles.length, 205);
    const first = tiles[0].geometry;
    assert.equal(first.index.count, 3456);
    assert.equal(first.attributes.uv.count, 625);
    assert.equal(new Set(tiles.map(({ geometry }) => geometry.index)).size, 1, 'one uploaded index grid');
    assert.equal(new Set(tiles.map(({ geometry }) => geometry.attributes.uv)).size, 1, 'one uploaded UV grid');
    assert.equal(new Set(tiles.map(({ geometry }) => geometry.attributes.position)).size, tiles.length);
    assert.equal(new Set(tiles.map(({ geometry }) => geometry.attributes.normal)).size, tiles.length);
    assert.equal(new Set(tiles.map(({ material }) => material)).size, 1);
    const owned = new Set(tiles.map(({ geometry }) => geometry));
    let disposed = 0;
    for (const geo of owned) geo.addEventListener('dispose', () => disposed++);
    terrain.dispose();
    assert.equal(disposed, 205);
    assert.equal(terrain.group.children.length, 0);
  } finally {
    if (terrain.group.children.length) terrain.dispose();
  }
});

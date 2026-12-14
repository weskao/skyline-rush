import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';

test('Dune discards distant samples without changing any of the 205 terrain tiles', () => {
  const original = Math.hypot;
  let calls = 0, terrain;
  try {
    Math.hypot = (...args) => { calls++; return original(...args); };
    terrain = createDuneTerrain();
  } finally {
    Math.hypot = original;
  }
  try {
    assert.equal(terrain.group.children.length,205);
    const hash = createHash('sha256');
    for (const mesh of terrain.group.children) {
      hash.update(JSON.stringify([mesh.name,mesh.position.toArray(),mesh.userData]));
      for (const attr of [mesh.geometry.index,...Object.values(mesh.geometry.attributes)]) {
        const a = attr.array;
        hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
      }
    }
    assert.equal(hash.digest('hex'),'f9e64cfba8b54327ea80413fa69eefeba2e2ad8a3397311183faefdd02852e15');
    assert.ok(calls<=6_000_000,`terrain build still performs ${calls} distance calculations`);
  } finally {
    terrain.dispose();
  }
});


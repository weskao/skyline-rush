import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { monsoonTerrainMesh, setMonsoonDrainQuality } from '../src/courses/monsoon-terrain-mesh.ts';
import { MONSOON_RUINS_COURSE, monsoonEdgeLength, monsoonTerrainHeight, sampleMonsoonEdge, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

const palette = { mud: '#3d4136', jungle: '#244031' };
test('a broken stair and portal frame balance the monsoon guardian without touching any drivable edge', () => {
  const mat = new MeshStandardMaterial();
  const before = monsoonTerrainMesh(5280, 5520, 1, mat, palette, false);
  const after = monsoonTerrainMesh(5280, 5520, 1, mat, palette, true);
  const left = monsoonTerrainMesh(5280, 5520, -1, mat, palette, true);
  try {
    const g = after.geometry;
    const ranges = g.userData.courtyardStairs;
    assert.ok(ranges?.length >= 1, 'add a right-hand stair silhouette across from the original guardian');
    assert.equal(left.geometry.userData.courtyardStairs, undefined, 'leave the original side alone');
    const roads = ['ground', ...MONSOON_RUINS_COURSE.branches.map(b => b.id)].flatMap(id => {
      const len = monsoonEdgeLength(id), n = Math.ceil(len / 5);
      return Array.from({ length: n + 1 }, (_, i) => sampleMonsoonEdge(id, len * i / n).point);
    });
    const p = g.attributes.position;
    let triangles = 0, buried = 0, tall = 0;
    for (const range of ranges) {
      const { station, firstVertex, vertices, faces } = range;
      triangles += faces;
      const frame = sampleMonsoonRoute('ground', station);
      for (let i = firstVertex; i < firstVertex + vertices; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        assert.ok(roads.every(([rx,,rz]) => Math.hypot(x - rx, z - rz) >= 15.5), 'every original route remains clear');
        const lateral = (x - frame.point[0]) * frame.right[0] + (z - frame.point[2]) * frame.right[2];
        assert.ok(lateral > 15);
        if (y < monsoonTerrainHeight(station, lateral) - .3) buried++;
        if (y > monsoonTerrainHeight(station, lateral) + 6) tall++;
      }
    }
    assert.ok(triangles >= 80 && triangles <= 560 && buried >= 12 && tall >= 12);
    setMonsoonDrainQuality([after], false);
    assert.equal(g.drawRange.count, before.geometry.index.count, 'Low retains its original terrain range');
  } finally {
    for (const mesh of [before, after, left]) mesh.geometry.dispose();
    mat.dispose();
  }
});

test('a cold Low render skips detailed terrain just like a live switch back to Low', () => {
  const chunk = createMonsoonRuinsChunk({ from: 5280, to: 5520, quality: 'medium' });
  const drains = createMonsoonRuinsChunk({ from: 480, to: 720, quality: 'medium' });
  try {
    for (const holder of [chunk, drains]) {
      const meshes = holder.group.children.filter(m => Number.isInteger(m.geometry?.userData?.drainFirstIndex));
      assert.ok(meshes.length);
      holder.update(0, false, 'low');
      for (const mesh of meshes) assert.equal(mesh.geometry.drawRange.count, mesh.geometry.userData.drainFirstIndex);
      holder.update(0, false, 'medium');
      for (const mesh of meshes) assert.equal(mesh.geometry.drawRange.count, Infinity);
      holder.update(0, false, 'low');
      for (const mesh of meshes) assert.equal(mesh.geometry.drawRange.count, mesh.geometry.userData.drainFirstIndex);
    }
  } finally {
    chunk.dispose();
    drains.dispose();
  }
});

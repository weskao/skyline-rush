import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { glbJson, parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_CLASH_TOLERANCE } from '../src/tokyo-clash.ts';
import { TOKYO_SHOP_FRONT_REACH, TOKYO_SHOP_PIECES } from '../src/tokyo-shops-plan.ts';

const url = new URL('../public/models/tokyo-shops/tokyo-shops.glb', import.meta.url);

test('Koban has compact geometry and an emissive entrance at both shop LODs', async () => {
  const { scene } = await parseGlb(readFileSync(url));
  for (const name of ['shop_koban', 'shop_koban_lod1']) {
    const root = scene.getObjectByName(name);
    assert.ok(root, name);
    const bounds = new Box3().setFromObject(root).getSize(new Vector3());
    assert.ok(bounds.x < 6 && bounds.y < 4 && bounds.z < 5, `${name}: ${bounds.toArray()}`);
    let litEntrance = false;
    root.traverse(mesh => {
      if (!mesh.isMesh || mesh.material.name !== 'Shop glow') return;
      const light = new Box3().setFromObject(mesh);
      litEntrance = light.min.y < 1.5 && light.max.y > 2.2;
    });
    assert.ok(litEntrance, name);
  }
});

test('Tokyo shops GLB preserves all pivots, material roles, LOD budgets and the replaced house envelopes', async () => {
  const bytes = readFileSync(url);
  const { TOKYO_SHOPS_MODEL: model } = await import('../src/tokyo-shops-manifest.ts');
  assert.equal(bytes.length, model.glb.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), model.glb.sha256);
  const json = glbJson(bytes);
  assert.ok(json.extensionsUsed.includes('EXT_meshopt_compression'));
  assert.equal(json.images?.length ?? 0, 0);
  const { scene } = await parseGlb(bytes);
  scene.updateMatrixWorld(true);
  const names = TOKYO_SHOP_PIECES.flatMap(piece => [piece, piece + '_lod1']);
  assert.deepEqual(scene.children.map(node => node.name).sort(), [...model.nodes].sort());
  const point = new Vector3();
  const materials = new Set();
  const stats = {};
  let front = -Infinity;
  for (const name of names) {
    const node = scene.getObjectByName(name);
    assert.equal(node.isMesh, undefined, name);
    assert.deepEqual(node.position.toArray(), [0, 0, 0], name);
    let ground = Infinity, triangles = 0, draws = 0;
    node.traverse(mesh => {
      if (!mesh.isMesh) return;
      const positions = mesh.geometry.attributes.position;
      assert.equal(mesh.geometry.attributes.color.count, positions.count, name);
      triangles += (mesh.geometry.index?.count ?? positions.count) / 3;
      materials.add(mesh.material.name);
      draws++;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
        const { x, y, z } = point;
        const [left, right, back, face] = y < 2.6 ? [-4.28, 4.21, -3, 5.02]
          : y < 6 ? [-4.67, 4.67, -3.42, 3.93] : [-4.68, 4.68, -3.42, 3.43];
        const tolerance = TOKYO_CLASH_TOLERANCE;
        assert.ok(x >= left - tolerance && x <= right + tolerance && z >= back - tolerance && z <= face + tolerance &&
          y <= 14 + tolerance, `${name} envelope: ${point.toArray()}`);
        front = Math.max(front, z);
        ground = Math.min(ground, y);
      }
    });
    assert.ok(Math.abs(ground) < .005, `${name} ground: ${ground}`);
    assert.ok(triangles > 0 && triangles <= (name.endsWith('_lod1') ? 148 : 520), `${name}: ${triangles}`);
    assert.equal(draws, 2, name);
    stats[name] = { triangles, draws };
  }
  assert.deepEqual([...materials].sort(), ['Shop glow', 'Street structure']);
  assert.ok(Math.abs(front - TOKYO_SHOP_FRONT_REACH) < .005, `front: ${front}`);
  console.log('Tokyo shop asset costs', stats);
});

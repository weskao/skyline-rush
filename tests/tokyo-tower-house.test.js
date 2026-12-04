// Tokyo Afterdark's tower and house/shop detail, measured on the shipped GLB (glTF: y up, street front on +z).
// Tower proportions come from the operator's published figures (333 m tall, Main Deck 150 m, Top Deck 250 m)
// and the 88 m leg spacing recorded in assets-src/tokyo-afterdark/asset-brief.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';

const kit = (await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene;
kit.updateMatrixWorld(true);

function measure(name) {
  const points = [];
  const materials = new Set();
  let triangles = 0;
  let meshes = 0;
  kit.getObjectByName(name).traverse(mesh => {
    if (!mesh.isMesh) return;
    meshes += 1;
    materials.add(mesh.material.name);
    const { position } = mesh.geometry.attributes;
    triangles += (mesh.geometry.index?.count ?? position.count) / 3;
    for (let i = 0; i < position.count; i += 1) {
      const point = new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      point.material = mesh.material.name;
      points.push(point);
    }
  });
  return { points, materials, triangles, meshes };
}

const span = (points, low, high) => 2 * Math.max(...points.filter(p => p.y >= low && p.y <= high)
  .map(p => Math.max(Math.abs(p.x), Math.abs(p.z))));

for (const [name, ceiling] of [['tower', 2756], ['tower_far', 1508]]) {
  test(`${name} keeps the real tower's splayed-leg profile, deck heights and thin antenna`, () => {
    const { points, materials, triangles } = measure(name);
    const height = Math.max(...points.map(p => p.y));
    assert.ok(Math.abs(height - 167) < .1, `tip at ${height}`);
    const base = span(points, 4.5, 8) / height;
    assert.ok(Math.abs(base - 88 / 333) < .03, `leg span is ${base.toFixed(3)} of the height, real 0.264`);
    const waist = span(points, 48.5, 50.5) / height; // 93 m up, where the lattice has a joint
    assert.ok(waist > .09 && waist < .125, `waist is ${waist.toFixed(3)} of the height`);
    for (const [deck, low, high] of [['Main Deck', 61, 69], ['Top Deck', 112, 119]]) {
      assert.ok(points.some(p => p.material === 'Amber fixtures' && p.y >= low && p.y <= high), `${deck} is lit`);
    }
    assert.ok(span(points, 128.5, 200) <= 8, 'nothing wider than the antenna drum stands above the top deck');
    assert.ok(triangles <= ceiling, `${triangles} triangles`);
    for (const material of materials) {
      assert.ok(['Street structure', 'Amber fixtures', 'Vermilion light', 'Tower wash'].includes(material), material);
    }
  });
}

const FRONTAGES = { house_gable: [4.67, 340, 180], house_hip: [4.67, 340, 180], noren_shop: [5.07, 340, 180, 2] }; // the shop lantern is its second draw
for (const [name, [halfWidth, high, medium, draws = 1]] of Object.entries(FRONTAGES)) {
  for (const [node, ceiling] of [[name, high], [`${name}_medium`, medium]]) {
    test(`${node} keeps its footprint, its draws and its triangle ceiling`, () => {
      const { points, triangles, meshes } = measure(node);
      assert.equal(meshes, draws);
      assert.ok(triangles <= ceiling, `${triangles} triangles`);
      assert.ok(Math.max(...points.map(p => Math.abs(p.x))) <= halfWidth + .02, 'side overhang');
      assert.ok(Math.max(...points.map(p => p.z)) <= 5.2 && Math.min(...points.map(p => p.z)) >= -3.5, 'front and back');
    });
  }
}

for (const node of ['house_gable', 'house_gable_medium']) {
  test(`${node} has an upper-floor balcony over the street eave`, () => {
    const { points } = measure(node);
    assert.ok(points.some(p => p.y > 3.4 && p.y < 4.6 && p.z > 3.7 && p.z < 4.3));
  });
}

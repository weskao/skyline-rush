// The Tokyo street-vendor kit (assets-src/tokyo-yatai), measured on the shipped GLB (glTF: y up, front on +z).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import {
  TOKYO_SPECIES, TOKYO_STALLS, TOKYO_STALL_FAR, TOKYO_YATAI_ID, TOKYO_YATAI_MODEL,
} from '../src/tokyo-yatai-manifest.ts';

const kit = (await parseGlb(readFileSync(new URL(`../public/${TOKYO_YATAI_MODEL.url}`, import.meta.url)))).scene;
kit.updateMatrixWorld(true);

function measure(name) {
  const node = kit.getObjectByName(name);
  assert.ok(node, `${name} is in the GLB`);
  let triangles = 0, colours = true;
  const materials = new Set();
  node.traverse(mesh => {
    if (!mesh.isMesh) return;
    triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
    colours &&= !!mesh.geometry.attributes.color;
    materials.add(mesh.material.name);
  });
  return { box: new Box3().setFromObject(node), triangles, colours, materials };
}

test('the manifest registers the kit and every node the runtime asks for is in the GLB', () => {
  assert.equal(MODEL_MANIFEST[TOKYO_YATAI_ID], TOKYO_YATAI_MODEL);
  for (const name of TOKYO_YATAI_MODEL.nodes) assert.ok(kit.getObjectByName(name), `${name} missing`);
  assert.deepEqual([...TOKYO_YATAI_MODEL.nodes].sort(),
    [...TOKYO_SPECIES, ...TOKYO_STALLS, ...Object.values(TOKYO_STALL_FAR)].sort());
});

test('the whole kit stays inside its triangle and size budgets, on shared materials only', () => {
  let triangles = 0;
  const materials = new Set();
  for (const name of TOKYO_YATAI_MODEL.nodes) {
    const part = measure(name);
    triangles += part.triangles;
    for (const material of part.materials) materials.add(material);
  }
  assert.ok(triangles <= TOKYO_YATAI_MODEL.budgets.triangles, `${triangles} triangles`);
  assert.ok(readFileSync(new URL(`../public/${TOKYO_YATAI_MODEL.url}`, import.meta.url)).length <= TOKYO_YATAI_MODEL.budgets.bytes);
  assert.deepEqual([...materials].sort(), [...TOKYO_YATAI_MODEL.materials].sort());
});

test('every node carries its corner colours (the texture-like detail) and stands at a street scale', () => {
  for (const name of TOKYO_YATAI_MODEL.nodes) {
    const { box, colours } = measure(name);
    assert.ok(colours, `${name} lost COLOR_0`);
    const size = box.getSize(box.min.clone());
    assert.ok(Math.max(size.x, size.y, size.z) > .3 && Math.max(size.x, size.y, size.z) < 5, `${name} is ${size.toArray().map(n => n.toFixed(2))} m`);
  }
});

test('a stall stands on the ground with its front on +z, and its far node is a quarter of the triangles', () => {
  for (const stall of TOKYO_STALLS) {
    const near = measure(stall), far = measure(TOKYO_STALL_FAR[stall]);
    assert.ok(Math.abs(near.box.min.y) < .05, `${stall} floats ${near.box.min.y}`);
    assert.ok(near.box.max.z > -near.box.min.z, `${stall} is deeper at the back than the front`);
    assert.ok(far.triangles * 4 <= near.triangles, `${stall} far ${far.triangles} of ${near.triangles}`);
    assert.ok(Math.abs(far.box.max.y - near.box.max.y) < .5, `${stall} far node changed height`);
    assert.ok(far.box.getSize(far.box.min.clone()).x >= near.box.getSize(near.box.min.clone()).x * .6, `${stall} far node is much narrower`);
  }
});

test('ramen and oden are different silhouettes, not a recolour', () => {
  const ramen = measure('yatai_ramen').box.getSize(new Box3().min.clone()), oden = measure('yatai_oden').box.getSize(ramen.clone());
  assert.ok(Math.abs(ramen.x - oden.x) > .5 && Math.abs(ramen.y - oden.y) > .2);
});

test('the oden curtain uses the indigo fabric of the close-up reference', () => {
  const curtain = kit.getObjectByName('yatai_oden_noren');
  assert.ok(curtain);
  let blue = 0, red = 0;
  curtain.traverse(mesh => {
    if (!mesh.isMesh) return;
    const colour = mesh.geometry.attributes.color;
    for (let i = 0; i < colour.count; i++) {
      const [r, g, b] = [colour.getX(i), colour.getY(i), colour.getZ(i)];
      if (b > 3 * Math.max(r, g)) blue++;
      if (r > 3 * Math.max(g, b)) red++;
    }
  });
  assert.ok(blue >= 12 && red === 0, `the oden curtain has ${blue} indigo and ${red} saturated red fabric corners`);
});

// GLB shut lines use a darker tone of the same paint. Riftfin T2 uses its own shallow matte cut.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { PAINTS, paintCarModel } from '../src/appearance.ts';
import { addPlayerCarTrim } from '../src/player-car-appearance.ts';
import { bindGarageRig } from '../src/garage-model-rig.ts';
import { CARS } from '../src/car-catalog.ts';

// The Roadster's lines are procedural (roadster-side-details.ts); Solar ships dark translucent reveals (last test).
const TONED = Object.values(CARS).map(car => car.model).filter(id => id !== 'roadster2' && id !== 'solar-vortex-gt');
const load = async (id, suffix) => (await parseGlb(readFileSync(new URL(`../public/models/cars/${id}/${id}${suffix}.glb`, import.meta.url)))).scene;
const lines = scene => ['door_handle_l', 'door_handle_r'].flatMap(name => {
  const found = [];
  scene.getObjectByName(name)?.traverse(o => { if (o.isMesh) found.push(o); });
  return found;
});
/** The colour a line mesh is drawn with: its own pre-draw hook runs first, as WebGLRenderer does. */
const drawn = mesh => {
  mesh.onBeforeRender(null, null, null, mesh.geometry, mesh.material, null);
  return mesh.material.color.clone();
};
const luma = c => .2126 * c.r + .7152 * c.g + .0722 * c.b;
const hue = c => c.getHSL({ h: 0, s: 0, l: 0 }).h;

for (const id of TONED) for (const suffix of ['', '-low']) {
  test(`${id}${suffix}: door shut lines take a darker tone of every paint`, async () => {
    const riftfin = id === 'riftfin-t2';
    const scene = await load(id, suffix);
    addPlayerCarTrim(scene, id);
    const meshes = lines(scene);
    assert.equal(meshes.length >= 2, true, 'both doors carry shut lines');
    for (const [name, paint] of Object.entries(PAINTS)) {
      paintCarModel(scene, paint);
      const body = new THREE.Color(paint.paint);
      for (const mesh of meshes) {
        const line = drawn(mesh);
        const ratio = luma(line) / luma(body);
        const expectedTone = riftfin ? Math.abs(ratio - .78) < 1e-5 : ratio > .25 && ratio < .6;
        assert.ok(expectedTone, `${name}: line is ${ratio.toFixed(2)} of the paint's luminance`);
        if (body.getHSL({ h: 0, s: 0, l: 0 }).s > .2) assert.ok(Math.abs(hue(line) - hue(body)) < .01, `${name}: same hue as the paint`);
      }
    }
  });
}

test('on Pearl each GLB car keeps its shut-line colour and finish', async () => {
  const roadsterCut = new THREE.Color('#8a8e8d'); // mid tone of roadster-side-details.ts front/rear edges
  const riftfinCut = new THREE.Color(PAINTS.pearl.paint).multiplyScalar(.78);
  for (const id of TONED) {
    const riftfin = id === 'riftfin-t2';
    const expectedCut = riftfin ? riftfinCut : roadsterCut;
    const scene = await load(id, '');
    addPlayerCarTrim(scene, id);
    paintCarModel(scene, PAINTS.pearl);
    for (const mesh of lines(scene)) {
      const line = drawn(mesh), srgb = line.getRGB({}, THREE.SRGBColorSpace);
      const ref = expectedCut.getRGB({}, THREE.SRGBColorSpace);
      assert.ok(Math.abs(srgb.r - ref.r) < .06 && Math.abs(srgb.g - ref.g) < .06 && Math.abs(srgb.b - ref.b) < .06,
        `${id}: #${line.getHexString()} vs #${expectedCut.getHexString()}`);
      assert.equal(mesh.material.metalness, riftfin ? .08 : .16);
      assert.equal(mesh.material.roughness, riftfin ? .82 : .6);
    }
  }
});

test('a dressed Garage instance owns its line material, follows the live body and disposes it', async () => {
  const scene = await load('crimson-gt', '-low');
  addPlayerCarTrim(scene, 'crimson-gt');
  const car = new THREE.Group();
  car.userData.body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshPhysicalMaterial({ color: PAINTS.cobalt.paint }));
  const template = lines(scene)[0].material;
  const rig = bindGarageRig(car, scene);
  rig.update();
  const [mesh] = lines(scene);
  assert.notEqual(mesh.material, template, 'per-instance copy');
  const line = drawn(mesh), body = new THREE.Color(PAINTS.cobalt.paint);
  assert.ok(Math.abs(hue(line) - hue(body)) < .01);
  let disposed = false;
  mesh.material.addEventListener('dispose', () => { disposed = true; });
  rig.dispose();
  assert.equal(disposed, true);
});

test('a depth or override pass never has its material tinted', async () => {
  const scene = await load('riftfin-t2', '-low');
  addPlayerCarTrim(scene, 'riftfin-t2');
  paintCarModel(scene, PAINTS.crimson);
  const [mesh] = lines(scene);
  const depth = new THREE.MeshDepthMaterial(), mask = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  mesh.onBeforeRender(null, null, null, mesh.geometry, depth, null);
  mesh.onBeforeRender(null, null, null, mesh.geometry, mask, null);
  assert.equal(mask.color.getHexString(), 'ffffff');
});

test('Solar keeps its authored translucent reveals under every paint, at both LODs', async () => {
  for (const suffix of ['', '-low']) {
    const scene = await load('solar-vortex-gt', suffix);
    const authored = lines(scene).map(mesh => [mesh, mesh.material, mesh.material.color.getHex(), mesh.material.opacity]);
    assert.ok(authored.length >= 2, 'both doors carry reveals');
    addPlayerCarTrim(scene, 'solar-vortex-gt');
    for (const paint of Object.values(PAINTS)) {
      paintCarModel(scene, paint);
      for (const [mesh, material, color, opacity] of authored) {
        assert.equal(mesh.material, material);
        assert.deepEqual([drawn(mesh).getHex(), mesh.material.opacity], [color, opacity]);
      }
    }
  }
});

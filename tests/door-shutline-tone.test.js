// Door shut lines on the GLB cars follow the body paint, like the Roadster's (天航 R2) light cuts on Pearl:
// a darker tone of the same colour, never a near-black stripe or a contrasting colour on any paint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { PAINTS, paintCarModel } from '../src/appearance.ts';
import { addPlayerCarTrim } from '../src/player-car-appearance.ts';
import { bindGarageRig } from '../src/garage-model-rig.ts';

const CARS = ['crimson-gt', 'riftfin-t2', 'cyan-widebody-gt'];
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

for (const id of CARS) for (const suffix of ['', '-low']) {
  test(`${id}${suffix}: door shut lines take a darker tone of every paint`, async () => {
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
        assert.ok(ratio > .25 && ratio < .6, `${name}: line is ${ratio.toFixed(2)} of the paint's luminance`);
        if (body.getHSL({ h: 0, s: 0, l: 0 }).s > .2) assert.ok(Math.abs(hue(line) - hue(body)) < .01, `${name}: same hue as the paint`);
      }
    }
  });
}

test('on Pearl the GLB cars draw the Roadster\'s light gray cut, not black trim', async () => {
  const roadsterCut = new THREE.Color('#8a8e8d'); // mid tone of roadster-side-details.ts front/rear edges
  for (const id of CARS) {
    const scene = await load(id, '');
    addPlayerCarTrim(scene, id);
    paintCarModel(scene, PAINTS.pearl);
    for (const mesh of lines(scene)) {
      const line = drawn(mesh), srgb = line.getRGB({}, THREE.SRGBColorSpace), ref = roadsterCut.getRGB({}, THREE.SRGBColorSpace);
      assert.ok(Math.abs(srgb.r - ref.r) < .06 && Math.abs(srgb.g - ref.g) < .06 && Math.abs(srgb.b - ref.b) < .06,
        `${id}: #${line.getHexString()} vs Roadster #${roadsterCut.getHexString()}`);
      assert.equal(mesh.material.metalness, .16);
      assert.equal(mesh.material.roughness, .6);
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

// One paint path for every screen that draws a player car: the paint's colour, metalness, roughness and clearcoat
// (matte: none) come from PAINTS through applyPaintFinish, never a bare colour or the GLB's baked finish.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { PAINTS, paintCarModel } from '../src/appearance.ts';
import { CARS, defaultPaint } from '../src/car-catalog.ts';
import { driftPreviewCar } from '../src/garage-drift-preview.ts';
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const hex = material => material.color.getHexString();

for (const [id, paint] of Object.entries(PAINTS)) test(`Garage drift preview body wears ${id}'s whole finish, not only its colour`, () => {
  const { car, ownedMaterials } = driftPreviewCar(paint);
  const body = car.userData.body.material;
  assert.ok([...ownedMaterials.values()].includes(body), 'painted on the preview\'s own copy, never the game\'s material');
  assert.equal(hex(body), paint.paint.slice(1));
  assert.equal(body.metalness, paint.metalness);
  assert.equal(body.roughness, paint.roughness);
  assert.equal(body.userData.matte, paint.matte === true, 'the GLB rig copies this flag onto the model paint');
  if (paint.matte) assert.equal(body.clearcoat, 0);
  else assert.ok(body.clearcoat > 0, 'a glossy paint keeps the body clearcoat');
});

test('the drift preview is handed the selected paint preset, not its swatch colour', () => {
  const vue = read('GarageDriftPreview.vue');
  assert.match(vue, /createGarageDriftPreview\(canvas\.value, garageStudioView\.car, PAINTS\[garageView\.selected\] \?\? PAINTS\.pearl\)/);
  assert.doesNotMatch(vue, /\]\?\.paint \?\?/);
});

function model() {
  const root = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ name: 'car_paint', color: '#ff0000', metalness: 1, roughness: 0.05, clearcoat: 1 });
  const trim = new THREE.MeshStandardMaterial({ name: 'car_trim', color: '#123456', roughness: 0.55 });
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), paint), new THREE.Mesh(new THREE.BoxGeometry(), [paint, trim]));
  return { root, paint, trim };
}

test('paintCarModel paints every <x>_paint material of a bare model and leaves glass and trim alone', () => {
  const { root, paint, trim } = model();
  paintCarModel(root, PAINTS['matte-gray']);
  assert.deepEqual([hex(paint), paint.metalness, paint.roughness, paint.clearcoat, paint.userData.matte], ['45484c', 0.08, 0.82, 0, true]);
  assert.deepEqual([hex(trim), trim.roughness], ['123456', 0.55]);
  paintCarModel(root, PAINTS.crimson);
  assert.deepEqual([hex(paint), paint.metalness, paint.roughness, paint.clearcoat], ['9a1424', 0.74, 0.17, 1], 'glossy restores its clearcoat');
});

test('the car premiere paints the new car in its catalog default, whatever paint its GLB was baked with', () => {
  const stage = read('acquisition-car-stage.ts');
  // Behaviour of paintCarModel is covered above; the premiere has its own WebGL renderer, so its wiring is read here.
  assert.match(stage, /paintCarModel\(car, PAINTS\[defaultPaint\(id\)\]\)/);
  for (const car of Object.keys(CARS)) assert.ok(PAINTS[defaultPaint(car)], car + ' default is a shared paint');
});

// Matte Gray (Riftfin T2's default) drops the clearcoat on every surface that wears the paint; glossy paints keep theirs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { PAINTS } from '../src/appearance.ts';
import { createGarageStage } from '../src/garage-stage.ts';
import { CAR_STYLES, makeCar } from '../src/car-model.js';
import { createGarageModel } from '../src/garage-model.ts';

const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0)); };

test('the Garage stage drops its clearcoat for Matte Gray and restores it for every glossy paint', () => {
  const stage = createGarageStage(new THREE.Texture(), new THREE.Texture());
  const material = stage.scene.children.find(child => child.userData.body).userData.body.material;
  const coat = material.clearcoat;
  stage.setPaint(PAINTS['matte-gray']);
  assert.equal(material.clearcoat, 0);
  for (const [id, paint] of Object.entries(PAINTS)) {
    stage.setPaint(paint);
    assert.equal(material.clearcoat, paint.matte ? 0 : coat, id);
  }
});

test('a dressed GLB paint material follows the matte finish and keeps its own clearcoat for glossy paints', async () => {
  const car = makeCar(CAR_STYLES.roadster), scene = new THREE.Scene(), keep = new THREE.Group();
  car.add(keep);
  scene.add(car);
  const glb = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshPhysicalMaterial({ name: 'roadster_paint', clearcoat: 0.5 }));
  body.name = 'body';
  glb.add(body);
  const cache = { async load(id) { return { kind: 'model', id, instance: () => glb.clone(true), release() {} }; } };
  const model = createGarageModel({ id: 'roadster2', cache, dataset: {}, compile: async () => {} });
  const host = { name: 'studio', car, keep, scene };
  model.sync(true, 'high', host);
  await settle();
  const { applyPaintFinish } = await import('../src/appearance.ts');
  applyPaintFinish(car.userData.body.material, PAINTS['matte-gray']);
  model.sync(true, 'high', host);
  const paint = car.getObjectByName('body').material;
  assert.equal(paint.clearcoat, 0);
  applyPaintFinish(car.userData.body.material, PAINTS.pearl);
  model.sync(true, 'high', host);
  assert.equal(paint.clearcoat, 0.5, 'the GLB keeps its own coat, not the procedural body\'s');
});

test('the race car and the Coming Soon showcase write paint through the shared finish', () => {
  const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
  assert.match(read('world.js'), /applyPaintFinish\(player\.userData\.body\.material, paint, outdoorCarRoughness\(paint\.roughness\)\)/);
  assert.match(read('upcoming-showcase.ts'), /applyPaintFinish\(car\.userData\.body\.material[^,]*, next\)/);
});

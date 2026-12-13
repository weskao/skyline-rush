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

test('Garage precompiles the other finish using live materials and restores renderer state', async () => {
  const { createGaragePaintWarmup } = await import('../src/garage-paint-warmup.ts');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), car = new THREE.Group();
  const preset = new THREE.MeshPhysicalMaterial({ name: 'roadster_paint', clearcoat: .8 });
  const trim = new THREE.MeshPhysicalMaterial({ name: 'roadster_trim', clearcoat: .9 });
  const authored = new THREE.Group(), geometry = new THREE.BoxGeometry();
  authored.userData.garageModel = 'roadster2';
  authored.add(new THREE.Mesh(geometry, preset), new THREE.Mesh(geometry, trim));
  car.add(authored);
  const composerTarget = new THREE.WebGLRenderTarget(), previousTarget = new THREE.WebGLRenderTarget();
  let target = previousTarget, compiles = 0, fail = false;
  const renderer = {
    getRenderTarget: () => target,
    setRenderTarget: value => { target = value; },
    compile(bundle, lens, lighting) {
      compiles++;
      assert.equal(lens, camera);
      assert.equal(lighting, scene);
      assert.equal(target, composerTarget);
      assert.equal(bundle.children.length, 1, 'compile only the authored paint, not trim or VFX');
      assert.equal(bundle.children[0].geometry, geometry, 'reuse the same geometry without uploading it');
      assert.equal(bundle.children[0].material, preset);
      assert.equal(preset.clearcoat, compiles < 3 ? 0 : .8);
      assert.equal(trim.clearcoat, .9);
      if (fail) throw Error('compile failed');
    },
  };
  const warmup = createGaragePaintWarmup(renderer, camera);
  warmup.prepare(scene, car, composerTarget, 'coast');
  assert.equal(preset.clearcoat, .8);
  assert.equal(target, previousTarget);
  warmup.prepare(scene, car, composerTarget, 'coast');
  assert.equal(compiles, 1);
  warmup.reset();
  warmup.prepare(scene, car, composerTarget, 'coast');
  assert.equal(compiles, 2);
  preset.userData.paintClearcoat = .8;
  preset.clearcoat = 0;
  fail = true;
  assert.throws(() => warmup.prepare(scene, car, composerTarget, 'tokyo'), /compile failed/);
  assert.equal(preset.clearcoat, 0);
  assert.equal(target, previousTarget);
  fail = false;
  warmup.prepare(scene, car, composerTarget, 'tokyo');
  assert.equal(compiles, 4);
});

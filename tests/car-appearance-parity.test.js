import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CARS } from '../src/car-catalog.ts';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { createWorldGarageModel } from '../src/garage-model.ts';

const tick = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
const host = name => {
  const car = new THREE.Group(), keep = new THREE.Group(), scene = new THREE.Scene();
  car.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), keep);
  scene.add(car);
  return { name, car, keep, scene };
};
const modelAt = h => h.car.children.find(c => c.userData.garageModel);
function setup(getModel, search = '') {
  const canvas = new EventTarget();
  canvas.dataset = {};
  const home = host('home'), studio = host('studio'), showcase = host('showcase'), requests = [], compiles = [];
  const cache = {
    async load(id, { quality }) {
      requests.push([id, quality]);
      return { kind: 'model', id, instance() { const model = new THREE.Group(); model.userData.tier = quality; return model; }, release() {} };
    },
  };
  const renderer = { async compileAsync(object, camera, scene) { compiles.push(scene); } };
  const controller = createWorldGarageModel(canvas, renderer, new THREE.Camera(), search, '/', getModel, false, cache);
  return { home, studio, showcase, requests, compiles, controller };
}

for (const id of Object.values(CARS).map(car => car.model)) {
  for (const quality of ['high', 'low']) test(id + ': ' + quality + ' keeps one model and tier in Home, Garage, Studio and a direct race', async () => {
    const { home, studio, showcase, requests, compiles, controller } = setup(() => id);
    assert.ok(MODEL_MANIFEST[id].url && MODEL_MANIFEST[id].lods.some(lod => lod.quality === 'low'));
    assert.equal(controller.frame(quality, 'ready', false, null, showcase, home), true);
    await tick();
    assert.equal(modelAt(showcase)?.userData.tier, quality);
    assert.equal(controller.frame(quality, 'ready', true, studio, null, home), true);
    await tick();
    assert.equal(modelAt(studio)?.userData.tier, quality);
    assert.equal(controller.frame(quality, 'racing', false, null, null, home, true), true, 'direct start waits for race instance');
    await tick();
    assert.equal(modelAt(home)?.userData.garageModel, id);
    assert.equal(modelAt(home)?.userData.tier, quality);
    assert.equal(modelAt(studio), undefined);
    assert.equal(modelAt(showcase), undefined);
    assert.equal(controller.frame(quality === 'high' ? 'low' : 'high', 'racing', false, null, null, home), false);
    assert.equal(modelAt(home)?.userData.tier, quality, 'quality is stable after first shown race frame');
    assert.deepEqual(requests, [[id, quality]]);
    assert.deepEqual(compiles, [showcase.scene, studio.scene, home.scene]);
    controller.dispose();
  });
}

test('new equipped model at an instant start waits for the updated car, not a late old car', async () => {
  let model = 'roadster2';
  const { home, showcase, controller } = setup(() => model);
  controller.frame('low', 'ready', false, null, showcase, home);
  model = 'crimson-gt';
  assert.equal(controller.frame('low', 'racing', false, null, null, home, true), true);
  await tick();
  assert.equal(modelAt(home)?.userData.garageModel, model);
  assert.equal(modelAt(showcase), undefined);
  controller.dispose();
});

test('explicit probe stays limited to Garage and restores the equipped asset for racing', async () => {
  const { home, studio, controller, requests } = setup(() => 'roadster2', '?model=probe');
  controller.frame('high', 'ready', true, studio, null, home);
  await tick();
  assert.equal(modelAt(studio)?.userData.garageModel, 'pipeline-probe');
  controller.frame('high', 'ready', false, null, null, home);
  assert.equal(modelAt(studio), undefined);
  assert.equal(modelAt(home), undefined, 'diagnostic lobby stays off after closing Garage');
  controller.frame('high', 'racing', false, null, null, home, true);
  await tick();
  assert.equal(modelAt(home)?.userData.garageModel, 'roadster2');
  assert.deepEqual(requests, [['pipeline-probe', 'high'], ['roadster2', 'high']]);
  controller.dispose();
});

test('every visual surface uses the shared tier policy: Level medium resolves to the same model as High', async () => {
  const { playerCarAssetQuality } = await import('../src/player-car-appearance.ts');
  assert.deepEqual(['low', 'medium', 'high', 'ultra'].map(playerCarAssetQuality), ['low', 'high', 'high', 'high']);
  for (const path of ['world.js', 'acquisition-car-stage.ts'])
    assert.match(readFileSync(new URL('../src/' + path, import.meta.url), 'utf8'), /playerCarAssetQuality\(/);
});

test('same ready object remains an unpresented race until its first race frame', async () => {
  const { createWorldFrameReadiness } = await import('../src/world-frame-readiness.ts');
  const canvas = new EventTarget();
  canvas.setAttribute = canvas.removeAttribute = () => {};
  const frames = createWorldFrameReadiness(canvas);
  const race = { phase: 'ready', trackId: 'coast' };
  frames.presented(race, 'coast');
  race.phase = 'racing';
  assert.equal(frames.hasRaceFrame(race), false);
  frames.presented(race, 'coast');
  assert.equal(frames.hasRaceFrame(race), true);
  frames.invalidate();
  assert.equal(frames.hasRaceFrame(race), true, 'a scene invalidation is not a new race');
  assert.match(readFileSync(new URL('../src/world.js', import.meta.url), 'utf8'), /garageModel\.frame\(.*!frames\.hasRaceFrame\(race\)/);
});

for (const suffix of ['', '-low']) test('shared Roadster ' + (suffix ? 'Low' : 'High') + ' trim includes the authored canopy shutline', async () => {
  const { parseGlb } = await import('../scripts/assets/check-glb.mjs');
  const { addPlayerCarTrim } = await import('../src/player-car-appearance.ts');
  const { createRoadsterSideDetails } = await import('../src/roadster-side-details.ts');
  const { scene } = await parseGlb(readFileSync(new URL('../public/models/cars/roadster2/roadster2' + suffix + '.glb', import.meta.url)));
  const body = scene.getObjectByName('body');
  const noGlass = createRoadsterSideDetails(body);
  const name = 'Roadster paired door shut lines and rocker relief';
  addPlayerCarTrim(scene, 'roadster2');
  assert.ok(scene.getObjectByName(name).geometry.attributes.position.count >
    noGlass.getObjectByName(name).geometry.attributes.position.count, 'shared finish includes the additional glass-bound seam');
});

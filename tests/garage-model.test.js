// Phase 2 `?model=probe` Garage adapter: docs/designs/3d-pipeline/phase2-model-contracts.md §2 lifecycle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGarageModel, createWorldGarageModel, dressesRaceCar, garageModelId } from '../src/garage-model.ts';

import { raceRoofAvailable, solarRoofOpen } from '../src/solar-hardtop.ts';

const tick = () => new Promise(r => setTimeout(r, 0));

/** A procedural-car stand-in: two meshes plus a VFX group that must stay visible. */
function host(name = 'home') {
  const car = new THREE.Group(), keep = new THREE.Group(), scene = new THREE.Scene();
  const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const wheel = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  keep.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
  car.add(body, wheel, keep);
  scene.add(car);
  return { name, car, keep, scene, body, wheel };
}

/** Fake ModelCache recording loads/releases; each handle clones one shared probe tree. */
function fakeCache({ fail } = {}) {
  const log = [];
  const original = new THREE.Group();
  original.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), { name: 'wheel_fl' }));
  let n = 0;
  return {
    log,
    async load(id, { quality, signal } = {}) {
      const k = ++n;
      log.push(`load:${id}:${quality}`);
      await tick();
      if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
      if (fail) return { kind: 'fallback', id, fallback: 'procedural-car', reason: fail };
      return { kind: 'model', id, instance: () => original.clone(true), release: () => log.push(`release:${k}`) };
    },
  };
}

function setup(cacheOptions) {
  const cache = fakeCache(cacheOptions), dataset = {};
  const compiled = [];
  const model = createGarageModel({ id: 'pipeline-probe', cache, dataset, compile: async object => { compiled.push(object); } });
  return { cache, dataset, compiled, model };
}
const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
const drawn = object => object.layers.test(new THREE.Camera().layers);

test('garageModelId: only ?model=probe opts in', () => {
  assert.equal(garageModelId('?model=probe'), 'pipeline-probe');
  assert.equal(garageModelId('?perf&model=probe'), 'pipeline-probe');
  for (const search of ['', '?model=', '?model=Probe', '?model=pipeline-probe', '?model=../x']) assert.equal(garageModelId(search), null, search);
});

test('open: the probe replaces the procedural car (compiled first), VFX group stays drawn', async () => {
  const { model, dataset, compiled } = setup();
  const home = host();
  model.sync(true, 'high', home);
  assert.equal(dataset.garageModel, 'loading');
  await settle();
  assert.equal(dataset.garageModel, 'model');
  const probe = home.car.getObjectByName('wheel_fl');
  assert.ok(probe, 'probe instance attached to the car');
  assert.ok(compiled.some(o => o.getObjectByName('wheel_fl') === probe), 'compiled before it is shown');
  assert.equal(drawn(home.body), false);
  assert.equal(drawn(home.wheel), false);
  assert.equal(drawn(home.keep.children[0]), true, 'aero VFX keeps rendering');
  assert.equal(drawn(probe), true);
});

test('camera switch: Home ↔ Studio and repeated syncs reuse each instance with one load', async () => {
  const { model, cache, dataset } = setup();
  const home = host(), studio = host('studio');
  model.sync(true, 'high', home);
  await settle();
  const homeId = JSON.parse(dataset.garageModelInstances).home;
  model.sync(true, 'high', studio);
  await settle();
  model.sync(true, 'high', home);
  model.sync(true, 'high', null);
  model.sync(true, 'high', home);
  await settle();
  const ids = JSON.parse(dataset.garageModelInstances);
  assert.equal(ids.home, homeId, 'same Home instance');
  assert.ok(ids.studio && ids.studio !== homeId, 'Studio has its own clone');
  assert.deepEqual(cache.log, ['load:pipeline-probe:high']);
});

test('releasing the film Studio does not invalidate the fitted Home car', async () => {
  const { model, dataset } = setup();
  const home = host(), studio = host('studio');
  model.sync(true, 'high', home, 'garage');
  model.sync(true, 'high', studio, 'garage');
  await settle();
  const homeKey = model.instanceKey(home), studioKey = model.instanceKey(studio);
  assert.ok(homeKey && studioKey && homeKey !== studioKey);
  const before = dataset.garageModelInstances;
  model.sync(true, 'high', home, 'drive');
  assert.notEqual(dataset.garageModelInstances, before, 'the combined QA report changes');
  assert.equal(model.instanceKey(home), homeKey, 'Home still has the same silhouette');
  assert.equal(model.instanceKey(studio), undefined);
  model.sync(true, 'low', home, 'drive');
  await settle();
  assert.ok(model.instanceKey(home));
  assert.notEqual(model.instanceKey(home), homeKey, 'replacing the real Home model still refits it');
});

test('quality change: loads the other quality, swaps, then releases the old handle', async () => {
  const { model, cache, dataset } = setup();
  const home = host();
  model.sync(true, 'high', home);
  await settle();
  const before = JSON.parse(dataset.garageModelInstances).home;
  model.sync(true, 'low', home);
  assert.deepEqual(cache.log, ['load:pipeline-probe:high', 'load:pipeline-probe:low'], 'old handle kept until the new one resolves');
  await settle();
  assert.deepEqual(cache.log, ['load:pipeline-probe:high', 'load:pipeline-probe:low', 'release:1']);
  assert.notEqual(JSON.parse(dataset.garageModelInstances).home, before);
  assert.equal(home.car.children.filter(c => c.getObjectByName('wheel_fl')).length, 1, 'old instance removed');
});

test('close: detaches every instance, restores the procedural car and releases once', async () => {
  const { model, cache, dataset } = setup();
  const home = host(), studio = host('studio');
  model.sync(true, 'high', home);
  await settle();
  model.sync(true, 'high', studio);
  await settle();
  model.sync(false, 'high', null);
  model.sync(false, 'high', null);
  assert.equal(dataset.garageModel, 'off');
  for (const h of [home, studio]) {
    assert.equal(h.car.getObjectByName('wheel_fl'), undefined);
    assert.equal(drawn(h.body), true);
    assert.equal(drawn(h.wheel), true);
  }
  assert.deepEqual(cache.log, ['load:pipeline-probe:high', 'release:1']);
});

test('close while loading cancels the load; reopening loads again', async () => {
  const { model, cache, dataset } = setup();
  const home = host();
  model.sync(true, 'high', home);
  model.sync(false, 'high', null);
  await settle();
  assert.equal(dataset.garageModel, 'off');
  assert.equal(home.car.getObjectByName('wheel_fl'), undefined);
  model.sync(true, 'high', home);
  await settle();
  assert.equal(dataset.garageModel, 'model');
  assert.equal(cache.log.filter(l => l.startsWith('load')).length, 2);
});

test('switching cars while a model is compiling leaves the replacement in charge of the view', async () => {
  const dataset = {}, cache = fakeCache();
  const home = host();
  let finishOldCompile, startOldCompile;
  const oldCompiling = new Promise(resolve => { startOldCompile = resolve; });
  const oldCompile = new Promise(resolve => { finishOldCompile = resolve; });
  const previous = createGarageModel({ id: 'pipeline-probe', dataset, cache, compile: () => { startOldCompile(); return oldCompile; } });
  previous.sync(true, 'high', home);
  await oldCompiling;
  previous.dispose();

  const replacement = createGarageModel({ id: 'roadster2', dataset, cache, compile: async () => {} });
  replacement.sync(true, 'high', home);
  await settle();
  const shown = home.car.children.find(part => part.userData.garageModel === 'roadster2');
  assert.ok(shown);
  finishOldCompile();
  await settle();
  assert.deepEqual(JSON.parse(dataset.garageModelInstances), { home: shown.uuid });
  assert.equal(drawn(home.body), false);
});

test('fallback keeps the procedural car and reports the reason', async () => {
  const { model, dataset } = setup({ fail: 'missing' });
  const home = host();
  model.sync(true, 'high', home);
  await settle();
  assert.equal(dataset.garageModel, 'fallback:missing');
  assert.equal(drawn(home.body), true);
  assert.equal(home.car.getObjectByName('wheel_fl'), undefined);
});

test('context restore: warmup recompiles every attached instance without loading', async () => {
  const { model, cache, dataset, compiled } = setup();
  const home = host(), studio = host('studio');
  model.sync(true, 'high', home);
  await settle();
  model.sync(true, 'high', studio);
  await settle();
  const warmups = Number(dataset.garageModelWarmups);
  compiled.length = 0;
  model.warmAgain();
  await settle();
  assert.equal(compiled.length, 2);
  assert.equal(Number(dataset.garageModelWarmups), warmups + 2);
  assert.deepEqual(cache.log, ['load:pipeline-probe:high']);
});

// Task 4b: outside the Garage one car is shown at a time (Home showcase, Coming Soon showcase or the race car).
const instanceCount = (...hosts) => hosts.reduce((n, h) => n + h.car.children.filter(c => c.userData.garageModel).length, 0);

test('dressesRaceCar: only the roadster GLB dresses the Home showcase and race car; the probe stays Garage-only', () => {
  assert.equal(dressesRaceCar('roadster2'), true);
  assert.equal(dressesRaceCar('pipeline-probe'), false);
});

test("drive mode: showing another car moves the one instance there, with no second load", async () => {
  const { model, cache, dataset } = setup();
  const home = host(), showcase = host('showcase');
  model.sync(true, 'high', home, 'drive');
  await settle();
  model.sync(true, 'high', showcase, 'drive');
  await settle();
  assert.equal(instanceCount(home, showcase), 1);
  assert.equal(showcase.car.children.filter(c => c.userData.garageModel).length, 1);
  assert.equal(drawn(home.body), true, 'Home car restored');
  assert.deepEqual(Object.keys(JSON.parse(dataset.garageModelInstances)), ['showcase']);
  assert.deepEqual(cache.log, ['load:pipeline-probe:high']);
});

test('garage mode keeps Home and Studio dressed; drive mode afterwards drops the Studio copy', async () => {
  const { model, dataset } = setup();
  const home = host(), studio = host('studio');
  model.sync(true, 'high', home);
  await settle();
  model.sync(true, 'high', studio);
  await settle();
  assert.equal(instanceCount(home, studio), 2);
  model.sync(true, 'high', home, 'drive');
  assert.equal(instanceCount(home, studio), 1);
  assert.deepEqual(Object.keys(JSON.parse(dataset.garageModelInstances)), ['home']);
});

test('race mode never attaches a new instance mid-race; it dresses again once the race stops', async () => {
  const { model, compiled } = setup();
  const home = host();
  model.sync(true, 'high', home, 'race');
  await settle();
  model.sync(true, 'high', home, 'race');
  await settle();
  assert.equal(instanceCount(home), 0, 'loaded during the race but not shown');
  assert.equal(compiled.length, 0, 'nothing compiled after GO');
  model.sync(true, 'high', home, 'drive');
  await settle();
  assert.equal(instanceCount(home), 1);
  model.sync(true, 'high', home, 'race');
  assert.equal(instanceCount(home), 1, 'an instance shown before GO stays through the race');
});

test('a dress that finishes compiling after GO is not attached mid-race', async () => {
  const { model } = setup();
  const home = host();
  model.sync(true, 'high', home, 'drive'); // load + compile start before GO
  model.sync(true, 'high', home, 'race');
  await settle();
  model.sync(true, 'high', home, 'race');
  await settle();
  assert.equal(instanceCount(home), 0);
});

test('release: a disposed showcase car gives its instance back and is never dressed again', async () => {
  const { model, dataset } = setup();
  const showcase = host('showcase'), home = host();
  model.sync(true, 'high', showcase, 'drive');
  await settle();
  const instance = showcase.car.children.find(c => c.userData.garageModel);
  model.release(showcase);
  assert.equal(instance.parent, null);
  assert.equal(drawn(showcase.body), true);
  assert.deepEqual(JSON.parse(dataset.garageModelInstances), {});
  model.sync(true, 'high', home, 'drive');
  await settle();
  assert.equal(instanceCount(showcase), 0);
  assert.equal(instanceCount(home), 1);
  model.release(host('never-shown')); // unknown host: no-op
});

test('a dressed GLB reflects the host car\'s softened map, set before compiling (Roadster washed white in Coast rain)', async () => {
  const { applyCarReflections, CAR_REFLECTION } = await import('../src/car-reflections.ts');
  const carMap = new THREE.Texture(), paint = new THREE.MeshPhysicalMaterial({ name: 'roadster_paint' });
  const glb = new THREE.Group();
  glb.add(new THREE.Mesh(new THREE.BoxGeometry(), paint), new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
  const cache = { async load(id) { await tick(); return { kind: 'model', id, instance: () => glb.clone(true), release() {} }; } };
  const seen = [];
  const model = createGarageModel({ id: 'roadster2', cache, dataset: {}, compile: async ({ children: [body] }) => { seen.push([body.material.envMap, body.material.envMapIntensity]); } });
  const home = host();
  home.body.material = new THREE.MeshStandardMaterial();
  applyCarReflections(home.car, carMap);
  model.sync(true, 'high', home, 'drive');
  await settle();
  assert.deepEqual(seen, [[carMap, CAR_REFLECTION.intensity]], 'compiled with the car map, never with the scene HDRI');
  assert.equal(paint.envMap, null, 'the cached GLB keeps its authored environment');

  const bare = new THREE.MeshPhysicalMaterial(), plain = new THREE.Group();
  plain.add(new THREE.Mesh(new THREE.BoxGeometry(), bare));
  const other = createGarageModel({ id: 'roadster2', dataset: {}, compile: async () => {},
    cache: { async load(id) { await tick(); return { kind: 'model', id, instance: () => plain.clone(true), release() {} }; } } });
  other.sync(true, 'high', host(), 'drive');
  await settle();
  assert.equal(bare.envMap, null, 'a host car without its own map leaves the GLB as authored');
});


test('the race GLB gets softer glass and clear coat without altering the Studio instance', async () => {
  const home = host(), studio = host('studio');
  const paint = new THREE.MeshPhysicalMaterial({ name: 'car_paint', roughness: 0.17, clearcoat: 0.9, clearcoatRoughness: 0.06 });
  const glass = new THREE.MeshPhysicalMaterial({ name: 'car_glass', roughness: 0.07, clearcoat: 0.95, clearcoatRoughness: 0.06 });
  const source = new THREE.Group();
  const glassMaterials = [glass, new THREE.MeshBasicMaterial()];
  for (const [name, material] of [['roof', paint], ['glass', glassMaterials]]) {
    source.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), material), { name }));
  }
  const map = new THREE.Texture();
  for (const target of [home, studio]) {
    target.body.material = new THREE.MeshPhysicalMaterial({ envMap: map, roughness: 0.24 });
    target.car.userData.body = target.body;
  }
  const cache = { load: async () => ({ kind: 'model', instance: () => source.clone(true), release() {} }) };
  const model = createGarageModel({ id: 'roadster2', cache, dataset: {}, compile: async () => {} });
  model.sync(true, 'high', home);
  await settle();
  model.sync(true, 'high', studio);
  await settle();
  const finishOf = (target, name) => [target.car.getObjectByName(name).material].flat()[0];
  for (const name of ['roof', 'glass']) {
    const raceFinish = finishOf(home, name);
    const studioFinish = finishOf(studio, name);
    assert.ok(raceFinish.clearcoatRoughness > 0.15, `${name}: clear-coat lobe is broader in the race`);
    assert.equal(studioFinish.clearcoatRoughness, 0.06);
    assert.equal(raceFinish.clearcoat, studioFinish.clearcoat);
  }
  assert.ok(finishOf(home, 'glass').roughness > 0.15);
  assert.equal(glass.roughness, 0.07, 'the source model keeps its authored finish');
  model.dispose();
});

test('the selected car stays pending through compilation and settles on a failed compile', async () => {
  let rejectCompile;
  const compile = async () => new Promise((_, reject) => { rejectCompile = reject; });
  const model = createGarageModel({ id: 'pipeline-probe', cache: fakeCache(), compile, dataset: {} });
  const home = host();
  assert.equal(model.sync(true, 'high', home, 'drive'), true, 'the model request is pending');
  await settle();
  assert.equal(model.sync(true, 'high', home, 'drive'), true, 'a decoded GLB is still pending during shader compilation');
  rejectCompile(new Error('unsupported material'));
  await settle();
  assert.equal(model.sync(true, 'high', home, 'drive'), false, 'a failed compile settles to the procedural model');
  assert.equal(drawn(home.body), true);
  assert.equal(home.car.getObjectByName('wheel_fl'), undefined);
  model.dispose();
});

test('Garage arrival follows the active model through rapid switches and a failed download', async () => {
  const canvas = Object.assign(new EventTarget(), { dataset: {} });
  const home = host();
  const pending = new Map();
  let selected = 'roadster2';
  const model = createWorldGarageModel(canvas, { compileAsync: async () => {} }, new THREE.PerspectiveCamera(),
    '', '/', () => selected, false, {
      load: (id, { signal }) => new Promise(resolve => {
        pending.set(id, { resolve, signal });
      }),
    });
  const frame = (open = true) => model.frame('low', 'ready', open, null, null, home);
  const success = id => pending.get(id).resolve({
    kind: 'model', id, instance: () => new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())),
    release() {},
  });
  try {
    frame(false);
    success('roadster2');
    await settle();
    frame();
    assert.equal(canvas.dataset.garageCarArrival, undefined);
    selected = 'crimson-gt';
    frame();
    assert.equal(canvas.dataset.garageCarArrival, 'loading');
    selected = 'riftfin-t2';
    frame();
    assert.equal(pending.get('crimson-gt').signal.aborted, true);
    success('crimson-gt');
    await settle();
    frame();
    assert.equal(canvas.dataset.garageCarArrival, 'loading');
    assert.equal(model.instanceKey(home), undefined);
    pending.get('riftfin-t2').resolve({ kind: 'fallback', id: 'riftfin-t2', fallback: 'procedural-car', reason: 'network' });
    await settle();
    frame();
    assert.equal(canvas.dataset.garageCarArrival, 'unavailable');
    selected = 'cyan-widebody-gt';
    frame();
    assert.equal(canvas.dataset.garageCarArrival, 'loading');
    success('cyan-widebody-gt');
    await settle();
    frame();
    model.presented(home.scene);
    assert.equal(canvas.dataset.garageCarArrival, undefined);
    assert.ok(model.instanceKey(home));
    frame(false);
    assert.equal(canvas.dataset.garageCarArrival, undefined);
  } finally { model.dispose(); }
});


test('the working Solar hardtop is available on Home, in Practice/race, and in paused Driving settings', async () => {
  const canvas = Object.assign(new EventTarget(), { dataset: {} });
  const home = host(), showcase = host('showcase');
  let selected = 'solar-vortex-gt', missingDeck = false;
  const model = createWorldGarageModel(canvas, { compileAsync: async () => {} }, new THREE.PerspectiveCamera(),
    '', '/', () => selected, false, {
      async load(id) {
        const shell = new THREE.Group();
        if (id === 'solar-vortex-gt') {
          shell.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), { name: 'solar_roof' }));
          if (!missingDeck) shell.add(Object.assign(new THREE.Group(), { name: 'solar_deck' }));
        }
        return { kind: 'model', id, instance: () => shell.clone(true), release() {} };
      },
    });
  const frame = (phase, { garage = false, preview = null, opening = false, time = 0, reducedMotion = false } = {}) =>
    model.frame('low', phase, garage, null, preview, home, false, opening, { time, animate: false, reducedMotion });
  try {
    frame('ready');
    assert.equal(raceRoofAvailable.value, false, 'while the model is loading');
    await settle();
    frame('ready');
    assert.equal(raceRoofAvailable.value, true, 'when the equipped Solar is dressed on Home');
    const roof = home.car.getObjectByName('solar_roof');
    const before = roof.position.y;
    solarRoofOpen.value = true;
    frame('ready', { time: .6 });
    assert.equal(raceRoofAvailable.value, true);
    assert.ok(roof.position.y > before, 'Home plays the hardtop lifting before it retracts');
    solarRoofOpen.value = false;
    frame('ready', { time: .7, reducedMotion: true });
    assert.equal(roof.position.y, before, 'reduced motion places the roof in the final pose immediately');
    for (const phase of ['countdown', 'racing', 'paused']) {
      frame(phase, { time: 1 });
      assert.equal(raceRoofAvailable.value, true, phase);
    }
    frame('finished');
    assert.equal(raceRoofAvailable.value, false, 'the race has ended');
    for (const options of [{ garage: true }, { preview: showcase }, { opening: true }]) {
      frame('ready', options);
      assert.equal(raceRoofAvailable.value, false, 'separate Garage, preview and opening scenes do not expose the driving toggle');
    }
    selected = 'roadster2';
    frame('ready');
    await settle();
    frame('ready');
    assert.equal(raceRoofAvailable.value, false, 'fixed-roof car');
    selected = 'solar-vortex-gt';
    missingDeck = true;
    frame('ready');
    await settle();
    frame('ready');
    assert.equal(raceRoofAvailable.value, false, 'a shell without the functioning hardtop');
  } finally {
    solarRoofOpen.value = false;
    model.dispose();
  }
});

test('an already viewed Garage car is painted on the next frame without a wire, fetch or shader warmup', async () => {
  const canvas = Object.assign(new EventTarget(), { dataset: {} });
  const studio = host('studio'), home = host();
  const cache = fakeCache(), compiled = [];
  let selected = 'solar-vortex-gt';
  const model = createWorldGarageModel(canvas, { compileAsync: async instance => { compiled.push(instance); } },
    new THREE.PerspectiveCamera(), '', '/', () => selected, false, cache);
  const frame = (open = true, quality = 'low') => model.frame(quality, 'ready', open, open ? studio : null, null, home);
  const names = () => studio.car.children.map(part => part.userData.garageModel ?? part.userData.garageShimmer).filter(Boolean);
  const keys = new Map();
  try {
    for (const id of ['solar-vortex-gt', 'cyan-widebody-gt', 'crimson-gt', 'riftfin-t2', 'roadster2']) {
      selected = id;
      frame();
      assert.deepEqual(names(), [id], 'cold: single selected loading wire and no previous car');
      await settle();
      frame();
      model.presented(studio.scene);
      keys.set(id, model.instanceKey(studio));
      assert.ok(keys.get(id));
    }
    for (const id of ['solar-vortex-gt', 'riftfin-t2', 'crimson-gt', 'cyan-widebody-gt', 'roadster2']) {
      selected = id;
      assert.equal(frame(), false, 'no cold task is pending on the first frame back');
      assert.equal(model.instanceKey(studio), keys.get(id), 'reuse the compiled, exact instance');
      assert.deepEqual(names(), [id], 'no stale car or intermediate loading wire');
      assert.equal(canvas.dataset.garageCarArrival, undefined);
    }
    assert.equal(cache.log.filter(line => line.startsWith('load:')).length, 5);
    assert.equal(compiled.length, 5);
    assert.equal(cache.log.filter(line => line.startsWith('release:')).length, 0);
    frame(false);
    await settle();
    assert.deepEqual(names(), [], 'no Studio car remains attached after leaving the Garage');
    assert.equal(cache.log.filter(line => line.startsWith('release:')).length, 4);
  } finally { model.dispose(); }
});

test('the Solar wire uses its own colors, holds through compilation and retires only when its live scene presents', async () => {
  const canvas = Object.assign(new EventTarget(), { dataset: {} });
  const studio = host('studio'), home = host();
  let finishCompile;
  const warming = new Promise(resolve => { finishCompile = resolve; });
  const model = createWorldGarageModel(canvas, { compileAsync: () => warming },
    new THREE.PerspectiveCamera(), '', '/', () => 'solar-vortex-gt', false, fakeCache());
  const frame = (time, animate = true) => model.frame('low', 'ready', true, studio, null, home, false, false, { time, animate });
  try {
    frame(2);
    const wire = studio.car.getObjectByName('Garage loading silhouette');
    assert.equal(wire.userData.garageShimmer, 'solar-vortex-gt');
    assert.equal(wire.material.uniforms.lineColor.value.getHex(), 0xffe42b);
    await settle();
    frame(2.5);
    assert.equal(wire.material.uniforms.time.value, .5);
    frame(3, false);
    assert.equal(wire.material.uniforms.flowEnabled.value, 0);
    finishCompile();
    await settle();
    frame(3.5);
    assert.equal(canvas.dataset.garageCarArrival, 'loading', 'compile success is not a presented scene');
    assert.ok(model.instanceKey(studio), 'exact full model is ready to submit');
    model.presented(home.scene);
    assert.equal(canvas.dataset.garageCarArrival, 'loading', 'wrong scene cannot retire the loading state');
    model.presented(studio.scene);
    assert.equal(canvas.dataset.garageCarArrival, undefined);
    assert.equal(studio.car.getObjectByName('Garage loading silhouette'), undefined);
  } finally { model.dispose(); }
});

test('a parked Solar instance is not reused after the quality changes or its Studio host is released', async () => {
  const canvas = Object.assign(new EventTarget(), { dataset: {} });
  const studio = host('studio'), replacement = host('studio'), home = host();
  let selected = 'solar-vortex-gt';
  const cache = fakeCache();
  const model = createWorldGarageModel(canvas, { compileAsync: async () => {} }, new THREE.PerspectiveCamera(),
    '', '/', () => selected, false, cache);
  const frame = (quality, showing = studio) => model.frame(quality, 'ready', true, showing, null, home);
  try {
    frame('low');
    await settle();
    frame('low');
    const first = model.instanceKey(studio);
    selected = 'roadster2';
    frame('low');
    await settle();
    selected = 'solar-vortex-gt';
    assert.equal(frame('high'), true);
    await settle();
    frame('high');
    assert.notEqual(model.instanceKey(studio), first);
    selected = 'roadster2';
    frame('high');
    await settle();
    model.release(studio);
    assert.equal(instanceCount(studio), 0);
    selected = 'solar-vortex-gt';
    assert.equal(frame('high', replacement), true);
    await settle();
    assert.ok(model.instanceKey(replacement));
    assert.deepEqual(cache.log.filter(line => line.startsWith('load:solar')), [
      'load:solar-vortex-gt:low', 'load:solar-vortex-gt:high', 'load:solar-vortex-gt:high',
    ]);
  } finally { model.dispose(); }
});

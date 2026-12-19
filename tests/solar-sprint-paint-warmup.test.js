// Solar Sprint (eclipse-yellow) wraps every non-Solar GLB paint in the Solar stripe shader. Switching to it in the
// Garage compiled four new programs mid-click (develop run 50505074701, 185 -> 189), so the Garage warmup compiles
// that variant up front while Solar content is enabled, then hands each material back unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGaragePaintWarmup } from '../src/garage-paint-warmup.ts';
import { prepareSolarPosition } from '../src/solar-livery.ts';

function rig() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ name: 'roadster_paint', clearcoat: .8 });
  const solar = new THREE.MeshPhysicalMaterial({ name: 'solar_paint', clearcoat: .8 });
  const authored = new THREE.Group();
  authored.userData.garageModel = 'roadster2';
  const body = new THREE.Mesh(new THREE.BoxGeometry(), paint), badge = new THREE.Mesh(new THREE.BoxGeometry(), solar);
  authored.add(body, badge);
  car.add(authored);
  prepareSolarPosition(body, authored);
  const keys = [];
  let target = null;
  const renderer = {
    getRenderTarget: () => target,
    setRenderTarget: value => { target = value; },
    compile(bundle) { for (const mesh of bundle.children) keys.push([mesh.material.name, mesh.material.customProgramCacheKey(), mesh.material.clearcoat]); },
  };
  return { scene, camera, car, paint, solar, keys, renderer, composer: new THREE.WebGLRenderTarget() };
}

test('with Solar content enabled, the Garage warmup also compiles the Solar Sprint stripes on other paints', () => {
  const { scene, camera, car, paint, keys, renderer, composer } = rig();
  const key = paint.customProgramCacheKey(), compile = paint.onBeforeCompile, version = paint.version;
  paint.userData.paintClearcoat = .8;
  paint.clearcoat = 0; // Matte Gray is on: Solar Sprint is glossy, so its stripes compile with the coat
  createGaragePaintWarmup(renderer, camera, { solarSprint: true }).prepare(scene, car, composer, 'coast');
  assert.deepEqual(keys.filter(([, k]) => k.endsWith(':solar-stripes')), [['roadster_paint', key + ':solar-stripes', .8]]);
  assert.ok(!keys.some(([name, k]) => name === 'solar_paint' && k.endsWith(':solar-stripes')), 'the Solar body keeps its own livery');
  assert.equal(paint.customProgramCacheKey(), key, 'the live paint keeps its program');
  assert.equal(paint.onBeforeCompile, compile);
  assert.equal(paint.clearcoat, 0);
  assert.ok(paint.version > version, 'the live paint picks its own program again');
});

test('with Solar content hidden, the warmup compiles no Solar Sprint variant', () => {
  const { scene, camera, car, keys, renderer, composer } = rig();
  createGaragePaintWarmup(renderer, camera, { solarSprint: false }).prepare(scene, car, composer, 'coast');
  assert.ok(keys.length > 0);
  assert.ok(!keys.some(([, k]) => k.endsWith(':solar-stripes')));
});

test('a failed Solar Sprint compile still hands the paint back unchanged', () => {
  const { scene, camera, car, paint, renderer, composer } = rig();
  const key = paint.customProgramCacheKey(), compile = paint.onBeforeCompile;
  renderer.compile = bundle => { if (bundle.children.some(mesh => mesh.material.customProgramCacheKey().endsWith(':solar-stripes'))) throw Error('compile failed'); };
  assert.throws(() => createGaragePaintWarmup(renderer, camera, { solarSprint: true }).prepare(scene, car, composer, 'coast'), /compile failed/);
  assert.equal(paint.customProgramCacheKey(), key);
  assert.equal(paint.onBeforeCompile, compile);
  assert.equal(paint.clearcoat, .8);
});

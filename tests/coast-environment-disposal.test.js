import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DataTexture, PMREMGenerator, Texture, WebGLRenderTarget } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { createCoastEnvironments } from '../src/coast-environment.ts';

test('dispose releases the PMREM render buffers, including the repainted car studio', async (t) => {
  const source = new DataTexture(new Uint16Array(4), 1, 1);
  const ready = new WebGLRenderTarget(2, 2), painted = new WebGLRenderTarget(2, 2), studio = new WebGLRenderTarget(2, 2);
  const releases = new Map([[source, 0], [ready, 0], [painted, 0], [studio, 0]]);
  for (const target of releases.keys()) target.addEventListener('dispose', () => releases.set(target, releases.get(target) + 1));
  t.mock.method(HDRLoader.prototype, 'loadAsync', async () => source);
  t.mock.method(PMREMGenerator.prototype, 'fromEquirectangular', () => ready);
  let sceneCount = 0;
  t.mock.method(PMREMGenerator.prototype, 'fromScene', () => sceneCount++ ? studio : painted);
  const copies = [], car = new Texture();
  const env = createCoastEnvironments({ copyTextureToTexture: (a, b) => copies.push([a, b]) }, '/', car);
  await env.preload(['night']);
  assert.equal(env.get('night'), ready.texture);
  env.paintCars('night');
  env.paintCars(null);
  assert.deepEqual(copies, [[painted.texture, car], [studio.texture, car]]);
  env.dispose();
  env.dispose();
  assert.equal(env.get('night'), undefined);
  assert.deepEqual([...releases.values()], [1, 1, 1, 1]);
});

test('a late HDR decode is disposed without allocating a target for a removed world', async (t) => {
  const source = new DataTexture(new Uint16Array(4), 1, 1);
  let release;
  t.mock.method(HDRLoader.prototype, 'loadAsync', () => new Promise(resolve => { release = resolve; }));
  const generate = t.mock.method(PMREMGenerator.prototype, 'fromEquirectangular', () => new WebGLRenderTarget(2, 2));
  const onDispose = t.mock.fn();
  source.addEventListener('dispose', onDispose);
  const env = createCoastEnvironments({}, '/');
  const pending = env.preload(['day']);
  env.dispose();
  release(source);
  await pending;
  assert.equal(generate.mock.callCount(), 0);
  assert.equal(onDispose.mock.callCount(), 1);
});

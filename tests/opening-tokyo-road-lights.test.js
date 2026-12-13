import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, PointLight } from 'three';
import { createOpeningTokyoRoadLights } from '../src/opening-tokyo-road-lights.ts';

const shaderFor = () => ({
  fragmentShader: '#include <lights_pars_begin>\n#include <lights_fragment_begin>',
  uniforms: {},
});
function lamps() {
  const left = new PointLight(0xa3d5fa, 9, 46, 2);
  const right = new PointLight(0xf0ad91, 12, 46, 2);
  left.position.set(-10, 6, -26);
  right.position.set(10, 6, -26);
  return [left, right];
}

test('opening road keeps both lamp equations but does not light the entire scene', () => {
  const road = new MeshStandardMaterial(), street = new MeshStandardMaterial(), lights = lamps();
  road.onBeforeCompile = shader => { shader.uniforms.original = { value: 7 }; };
  road.customProgramCacheKey = () => 'road';
  const film = createOpeningTokyoRoadLights(lights);
  assert.equal(film.apply(road), true);
  assert.equal(road.customProgramCacheKey(), 'road/opening-tokyo-road-v1');
  assert.deepEqual(lights.map(light => light.visible), [false, false]);
  const shader = shaderFor();
  road.onBeforeCompile(shader, {});
  assert.equal(shader.uniforms.original.value, 7);
  assert.match(shader.fragmentShader, /getDistanceAttenuation/);
  assert.match(shader.fragmentShader, /RE_Direct\(/);
  assert.doesNotMatch(street.onBeforeCompile.toString(), /openingTokyoRoad/);
  assert.deepEqual(shader.uniforms.openingTokyoRoadPosition.value[1].toArray(), [10, 6, -26, 46]);
  assert.deepEqual(shader.uniforms.openingTokyoRoadColor.value[1].toArray(), [...lights[1].color.toArray().map(v => v * 12), 2]);
  const version = road.version;
  lights.forEach(light => { light.visible = true; });
  lights[1].position.z = -18;
  assert.equal(film.apply(road), true);
  assert.equal(shader.uniforms.openingTokyoRoadPosition.value[1].z, -18);
  assert.equal(road.version, version);
});

test('road swap and leaving the opening restore materials and visibility without touching other materials', () => {
  const oldRoad = new MeshStandardMaterial(), nextRoad = new MeshStandardMaterial(), lights = lamps();
  const original = oldRoad.onBeforeCompile, originalKey = oldRoad.customProgramCacheKey;
  const nextOriginal = nextRoad.onBeforeCompile;
  const film = createOpeningTokyoRoadLights(lights);
  film.apply(oldRoad);
  lights.forEach(light => { light.visible = true; });
  film.apply(nextRoad);
  assert.equal(oldRoad.onBeforeCompile, original);
  assert.equal(oldRoad.customProgramCacheKey, originalKey);
  assert.notEqual(nextRoad.onBeforeCompile, nextOriginal);
  film.clear();
  assert.equal(nextRoad.onBeforeCompile, nextOriginal);
  assert.deepEqual(lights.map(light => light.visible), [true, true]);
  assert.equal(film.apply(null), false);
  film.clear();
  nextRoad.dispose();
});

test('no road, partial lighting or reduced motion leaves world lights and shaders untouched', () => {
  const road = new MeshStandardMaterial(), lights = lamps(), film = createOpeningTokyoRoadLights(lights);
  const original = road.onBeforeCompile;
  assert.equal(film.apply(null), false);
  lights[1].visible = false;
  assert.equal(film.apply(road), false);
  assert.deepEqual(lights.map(light => light.visible), [true, false]);
  assert.equal(road.onBeforeCompile, original);
});

test('release does not overwrite a replacement atlas callback installed by the road owner', () => {
  const road = new MeshStandardMaterial(), lights = lamps(), film = createOpeningTokyoRoadLights(lights);
  film.apply(road);
  const replacement = () => {}, key = () => 'new-atlas';
  road.onBeforeCompile = replacement;
  road.customProgramCacheKey = key;
  film.clear();
  assert.equal(road.onBeforeCompile, replacement);
  assert.equal(road.customProgramCacheKey, key);
});

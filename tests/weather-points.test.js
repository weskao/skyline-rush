import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWeatherPoints } from '../src/weather-points.ts';

test('the shared weather particle set keeps its 180-point layout and lives outside world.js', () => {
  const { positions, geometry, points } = createWeatherPoints();
  assert.equal(positions.length, 180 * 3);
  assert.equal(geometry.attributes.position.array, positions);
  assert.equal(points.geometry, geometry);
  const i = 7;
  assert.deepEqual([...positions.slice(i * 3, i * 3 + 3)].map(x => +x.toFixed(4)),
    [Math.sin(i * 29) * 45, i * 17 % 32, -(i * 13 % 180)].map(x => +x.toFixed(4)));
  assert.equal(points.material.opacity, 0.65);
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.doesNotMatch(world, /new THREE\.Points\(weatherGeometry/);
  assert.match(world, /createWeatherPoints\(\)/);
});

test('rain is centred on the rendered car, not on its road-frame lateral offset', async () => {
  const { centerWeatherOn } = await import('../src/weather-points.ts');
  const { skyPosition } = await import('../src/sky-track.ts');
  const { Object3D } = await import('three');
  // CI 45844232055: on Spiral the road has already turned 20 m in, so a car 2.5 m right of centre sits off world z=0;
  // rain placed at (lane x, altitude + 25, 15) drifted 0.0006 m from the car the player sees.
  const car = new Object3D(); car.position.fromArray(skyPosition(60, 2.5, 1.2, 60));
  assert.ok(Math.abs(car.position.z) > 1e-3, 'the banked-road fixture must sit off world z=0');
  const { points } = createWeatherPoints();
  centerWeatherOn(points, car);
  assert.deepEqual(points.position.clone().sub(car.position).toArray().map(v => +v.toFixed(9)), [0, 25, 15]);
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.doesNotMatch(world, /weather\.position\.set\(visualCar/, 'no second, road-frame derivation of the car pose');
  const placed = world.indexOf('centerWeatherOn(weather, player)');
  assert.ok(placed > world.indexOf('updateCar(player, car, distance'), 'rain follows the pose drawn this frame, not last frame');
  assert.ok(placed > world.indexOf('player.position.z -= finishTravel'), 'and after the finish run-on moves the car');
});

test('atlas snow advects sideways and falls at different speeds without updating unseen flakes', () => {
  const weather=createWeatherPoints();
  const {positions,geometry}=weather;
  const before=positions.slice();
  weather.animate(90,60,false,2.7);
  const early=positions.slice();
  weather.animate(90.25,60,false,2.7);
  let stepped=0;
  for(let i=0;i<60;i++){
    const at=i*3;
    assert.ok(positions[at]>=-45 && positions[at]<45);
    assert.ok(positions[at+1]>=-30 && positions[at+1]<2);
    assert.equal(positions[at+2],before[at+2]);
    if (positions[at]>early[at] && positions[at+1]<early[at+1]) stepped++;
  }
  assert.ok(stepped>50,'most flakes drift with the wind, fixed volumes wrap only at the edges');
  assert.deepEqual(positions.slice(60*3),before.slice(60*3));
  const version=geometry.attributes.position.version;
  weather.animate(90.25,60,false,2.7);
  assert.equal(geometry.attributes.position.version,version,'the same frame never uploads again');
  weather.animate(91,180,true,0);
  for(let i=0;i<180;i++){
    assert.equal(positions[i*3],before[i*3]);
    assert.ok(Math.abs(positions[i*3+1] - ((i*17 - 91*18) % 32)) < 1e-5,'legacy rain is unchanged');
  }
});

test('Stormline rain drifts and falls in the existing cached batch, then restores the shared particle layout', () => {
  const weather=createWeatherPoints();
  const {positions,geometry,points}=weather;
  const material=points.material;
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <project_vertex>\ngl_PointSize = size;',fragmentShader:'#include <common>\n#include <map_particle_fragment>'};
  material.onBeforeCompile(shader,undefined);
  const state=shader.uniforms.atlasStormRain;
  assert.equal(state.value,0);
  const original=positions.slice();
  weather.animate(6,60,true,0,true);
  assert.equal(state.value,1);
  const first=positions.slice();
  weather.animate(6.08,60,true,0,true);
  let moved=0;
  for(let i=0;i<60;i++){
    const at=i*3;
    assert.ok(positions[at]>=-45&&positions[at]<45);
    assert.ok(positions[at+1]>=-30&&positions[at+1]<2);
    assert.equal(positions[at+2],original[at+2]);
    if(positions[at]>first[at]&&positions[at+1]<first[at+1]) moved++;
  }
  assert.ok(moved>52);
  assert.deepEqual(positions.slice(60*3),original.slice(60*3));
  const version=geometry.attributes.position.version;
  weather.animate(6.08,60,true,0,true);
  assert.equal(geometry.attributes.position.version,version);
  weather.animate(6.08,60,true,0);
  assert.equal(state.value,0);
  for(let i=0;i<180;i++) assert.equal(positions[i*3],original[i*3]);
  assert.equal(points.material,material);
  assert.equal(points.geometry,geometry);
  assert.equal(material.depthTest,true);
  assert.equal(material.depthWrite,false);
});

test('authored Aurora snow fades towards circular speck edges in the same cached weather draw', () => {
  const weather=createWeatherPoints(), {geometry,points}=weather, material=points.material;
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <logdepthbuf_vertex>',
    fragmentShader:'#include <common>\n#include <map_particle_fragment>'};
  material.onBeforeCompile(shader,undefined);
  const snow=shader.uniforms.atlasAuroraSnow;
  const rain=shader.uniforms.atlasStormRain;
  assert.equal(snow?.value,0,'legacy modes begin with square points');
  const key=material.customProgramCacheKey(), updates=geometry.attributes.position;
  weather.animate(31,60,false,2.7);
  const before=updates.version, xyz=updates.array.slice();
  weather.animate(31,60,false,2.7,false,true);
  assert.equal(snow.value,1);
  assert.equal(rain.value,0);
  assert.match(shader.fragmentShader,/1\.0\s*-\s*smoothstep\([^)]*snowRadius/);
  assert.equal(updates.version,before,'a shape change alone never uploads particle positions');
  assert.deepEqual(updates.array,xyz);
  weather.animate(31,60,false,2.7);
  assert.equal(snow.value,0,'Low and other snow modes restore the legacy sprite');
  weather.animate(31,60,true,0,true,true);
  assert.equal(snow.value,0,'a rain style cannot accidentally use the snow mask');
  assert.equal(rain.value,1);
  assert.equal(points.geometry,geometry);
  assert.equal(points.material,material);
  assert.equal(material.customProgramCacheKey(),key);
});

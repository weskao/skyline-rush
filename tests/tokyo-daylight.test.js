import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, PointLight, Vector3 } from 'three';
import { clearDay, spiralDay, trackLook } from '../src/track-look.ts';
import { COAST_ENV_VARIANTS, coastEnvPlan } from '../src/coast-lighting.ts';
import { COAST_SEA_MANIFEST } from '../src/coast-sea-manifest.ts';
import { COAST_SKY_MANIFEST } from '../src/coast-sky-manifest.ts';
import { createCoastLook } from '../src/coast-look.ts';
import { trackAssetPack } from '../src/track-asset-packs.ts';
import { createDayTint, createTokyoDaylight, tokyoLampGain, tokyoSunny, tourLight, updateWorldTourLamps } from '../src/world-tour-lighting.ts';

// Owner, 2026-12-07: Tokyo's `day` scene is a clear, sunny, lively day. Before, it kept the night key light
// (#a7b8d2 at 0.49), the overcast procedural sky and every night lamp under the shared grey `day` haze.

const DAY = COAST_ENV_VARIANTS.day;

test('Tokyo day reuses the clear-day sky Coast and Sky Spiral ship; every other Tokyo scene keeps its own', () => {
  for (const quality of ['medium', 'high'])
    assert.deepEqual(coastEnvPlan('tokyo', 'day', quality), { kind: 'hdri', variant: 'day' });
  assert.deepEqual(coastEnvPlan('tokyo', 'day', 'low'), { kind: 'room' });
  for (const preset of ['track', 'dusk', 'night', 'rain', 'fog', 'snow', 'aurora']) {
    assert.deepEqual(coastEnvPlan('tokyo', preset, 'high'), { kind: 'room' }, preset);
    assert.equal(clearDay('tokyo', preset), false, preset);
    assert.equal(tokyoSunny('tokyo', preset), false, preset);
  }
  assert.equal(clearDay('tokyo', 'day'), true);
  assert.equal(tokyoSunny('tokyo', 'day'), true);
  assert.equal(tokyoSunny('spiral', 'day'), false);
  // Coast Low keeps its own palette sun; Sky Spiral is unchanged.
  assert.equal(clearDay('coast', 'day'), false);
  assert.equal(spiralDay('spiral', 'track'), true);
  assert.equal(spiralDay('tokyo', 'day'), false);
});

function lookRig() {
  const room = { id: 'room' }, textures = {};
  const envs = { get: name => textures[name], preload: names => { for (const n of names) textures[n] = { id: n }; return Promise.resolve(); } };
  const scene = { environment: room, environmentIntensity: 0.42 };
  const renderer = { toneMappingExposure: .86 };
  const lens = { uniforms: { saturation: { value: 1 }, contrast: { value: 1 }, tint: { value: new Color(1, 1, 1) } } };
  const sun = { color: new Color('#a7b8d2'), intensity: .49, position: new Vector3(-215, 455, 145) };
  return { scene, renderer, sun, envs, look: createCoastLook({ scene, renderer, lens, room, roomIntensity: 0.42, envs, sun }) };
}

test('every tier lights Tokyo day with the warm day sun, and leaving it restores the night key light', async () => {
  for (const quality of ['low', 'medium', 'high']) {
    const { sun, look, scene, renderer } = lookRig();
    const night = sun.position.clone();
    look.update('tokyo', 'day', quality); // Low, and Medium+ while its HDRI is still loading
    assert.equal(sun.color.getHexString(), new Color(DAY.sun.color).getHexString(), quality);
    assert.equal(sun.intensity, DAY.sun.intensity, quality);
    assert.ok(sun.position.distanceTo(night) > 50, `${quality}: the light moved to the day sun`);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(scene.environment.id, quality === 'low' ? 'room' : 'day', quality);
    // Tokyo's night-built road and glass need more exposure under the day sky than Coast's scans.
    if (quality !== 'low') assert.equal(renderer.toneMappingExposure, trackLook('tokyo').dayExposure, quality);
    look.update('tokyo', 'track', quality);
    assert.equal(sun.color.getHexString(), 'a7b8d2', quality);
    assert.equal(sun.intensity, .49, quality);
    assert.ok(sun.position.distanceTo(night) < 1e-6, quality);
    assert.equal(scene.environment.id, 'room', quality);
    assert.equal(renderer.toneMappingExposure, .86, quality);
  }
});

test('the frame loop keeps the day sun on Tokyo and the existing key and fill everywhere else', () => {
  assert.deepEqual(tourLight('tokyo', false), { fill: .8, sun: .49 });
  assert.deepEqual(tourLight('cosmic', false), { fill: .62, sun: .75 });
  for (const id of ['taipei', 'alpine', 'coastal']) assert.deepEqual(tourLight(id, false), { fill: .98, sun: .75 }, id);
  const day = tourLight('tokyo', true);
  assert.equal(day.sun, DAY.sun.intensity);
  assert.ok(day.fill >= .8, 'shade stays readable');
  assert.equal(tourLight('tokyo', true), day, 'a constant row: nothing allocated per frame');
});

test('night-only light sources go dark in daylight without changing the light count', () => {
  const lamps = [0, 1].map(() => ({ visible: false, intensity: 0, color: new Color(), position: new Vector3() }));
  const place = () => [0, 0, 0];
  updateWorldTourLamps(lamps, 'tokyo', 700, false, place);
  assert.ok(lamps.every(lamp => lamp.visible && lamp.intensity > 1));
  updateWorldTourLamps(lamps, 'tokyo', 700, false, place, true);
  assert.ok(lamps.every(lamp => lamp.visible && lamp.intensity === 0), 'visible, so no lit shader recompiles');
  assert.equal(tokyoLampGain('Window glow', false), 1);
  assert.ok(tokyoLampGain('Window glow', true) <= .35);
  assert.equal(tokyoLampGain('Tower wash', true), 1, 'the tower keeps its orange and white paint');
});

function dayRig() {
  const sky = { top: { value: new Color('#1c315c') }, horizon: { value: new Color('#4b6895') }, cloudTint: { value: new Color('#192b4a') },
    cloudOpacity: { value: .96 }, cloudSun: { value: .12 } };
  const ground = { ground: { value: new Color('#2a3649') }, fogColor: { value: new Color('#405473') } };
  const disc = { visible: false }, dome = { visible: false };
  return { sky, ground, disc, dome, day: createTokyoDaylight({ sky, ground, disc, dome }) };
}

test('the procedural sky is a clear blue day on Low and returns to the night it came from', () => {
  const { sky, ground, disc, dome, day } = dayRig();
  day.update(true, true);
  const top = sky.top.value, horizon = sky.horizon.value;
  assert.ok(top.b > top.r * 2 && top.b > .25, 'blue zenith');
  assert.ok(horizon.r + horizon.g + horizon.b > top.r + top.g + top.b, 'brighter horizon');
  assert.ok(sky.cloudOpacity.value <= .4, 'no overcast');
  assert.equal(sky.cloudSun.value, 1);
  assert.notEqual(ground.ground.value.getHexString(), '2a3649');
  assert.equal(disc.visible, false, 'no sun disc without the sky dome that places it');
  dome.visible = true; day.update(true, true);
  assert.equal(disc.visible, true);
  day.update(false, true); // race-visuals.ts restores the sky colours it owns; this restores the rest
  assert.equal(sky.cloudSun.value, .12);
  assert.equal(ground.ground.value.getHexString(), '2a3649');
  assert.equal(ground.fogColor.value.getHexString(), '405473');
  assert.equal(disc.visible, false);
});

test('leaving for another track never overwrites what that track just set', () => {
  const { sky, ground, disc, day } = dayRig();
  day.update(true, true);
  sky.cloudSun.value = 1; ground.ground.value.set('#123456'); disc.visible = true; // world.js on the track change
  day.update(false, false);
  assert.equal(sky.cloudSun.value, 1);
  assert.equal(ground.ground.value.getHexString(), '123456');
  assert.equal(disc.visible, true);
});

test('the Tokyo pack carries the day sky at Medium and above, without Coast’s sea', () => {
  const medium = trackAssetPack('tokyo', 'medium').assets;
  assert.ok(medium.some(asset => asset.url === `environments/${DAY.file}`));
  const sky = COAST_SKY_MANIFEST.skies.day.files.find(file => file.width === 4096);
  assert.ok(medium.some(asset => asset.url === sky.url), 'the 4K day sky');
  assert.ok(!medium.some(asset => asset.url === COAST_SEA_MANIFEST.url));
  const low = trackAssetPack('tokyo', 'low').assets;
  assert.ok(!low.some(asset => asset.url === sky.url || asset.url === `environments/${DAY.file}` || asset.url === COAST_SEA_MANIFEST.url));
  assert.ok(trackAssetPack('coast', 'medium').assets.some(asset => asset.url === COAST_SEA_MANIFEST.url));
});

test('the night-coloured road is lightened in daylight and gets its own colour back', () => {
  const tint = createDayTint(2), road = { color: new Color(.1, .2, .3) }, low = { color: new Color(.05, .05, .1) };
  tint(road, false);
  assert.deepEqual(road.color.toArray(), [.1, .2, .3]);
  tint(road, true); tint(road, true);
  assert.deepEqual(road.color.toArray(), [.2, .4, .6], 'once, not once per frame');
  road.color.setRGB(.1, .2, .3); tint(road, true); // paved again (a tier change) while the sun is out
  assert.deepEqual(road.color.toArray(), [.2, .4, .6]);
  tint(low, true); // the tier's road changed
  assert.deepEqual(road.color.toArray(), [.1, .2, .3]);
  assert.deepEqual(low.color.toArray(), [.1, .1, .2]);
  low.color.setRGB(.3, .3, .3); tint(low, false); // another track coloured it: not ours to restore
  assert.deepEqual(low.color.toArray(), [.3, .3, .3]);
  tint(road, true); tint(road, false);
  assert.deepEqual(road.color.toArray(), [.1, .2, .3]);
});

test('the opening recolors only the existing Tokyo pair and restores the ordinary rail colors next draw', () => {
  const lamps=[new PointLight(),new PointLight()];
  const place = (_track,_advance,x,y) => [x,y,0];
  const read = () => lamps.map(lamp => [lamp.visible,lamp.intensity,lamp.position.toArray()]);
  updateWorldTourLamps(lamps,'tokyo',4950,false,place);
  const ordinary = read(), colors = lamps.map(lamp => lamp.color.getHexString());
  updateWorldTourLamps(lamps,'tokyo',4950,false,place,false,true);
  assert.deepEqual(lamps.map(lamp => lamp.color.getHexString()),['a3d5fa','f0ad91']);
  assert.deepEqual(read(),ordinary);
  updateWorldTourLamps(lamps,'tokyo',4950,false,place);
  assert.deepEqual(lamps.map(lamp => lamp.color.getHexString()),colors);
  updateWorldTourLamps(lamps,'tokyo',4950,true,place,false,true);
  assert.ok(lamps.every(lamp=>!lamp.visible));
});

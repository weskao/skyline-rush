// The Solar Vortex GT keeps its original lamp artwork on identifiable optics and its flank stripes on a denser atlas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { LODS, SOLAR, cast, glbBytes, loadSolar, worldTriangles } from './helpers/solar-cockpit.js';
import { PAINTS, paintCarModel } from '../src/appearance.ts';
import { frontLampMesh } from '../src/car-running-lights.ts';
import { glbJson } from '../scripts/assets/check-glb.mjs';

for (const [lod, url] of LODS) test(`${lod}: both legacy optics are visible, independently lit and recognised as front lamps`, async () => {
  const bytes = await glbBytes(url);
  const car = await loadSolar(url, bytes), lamp = car.getObjectByName('headlamp'), lens = car.getObjectByName('headlamp_lens');
  assert.ok(lamp?.isMesh && lens?.isMesh, 'one lit mesh and one lens');
  assert.ok(frontLampMesh(lamp), 'the automatic lights and ignition recognise the optic');
  const body = car.getObjectByName('body');
  const material = glbJson(bytes).materials.find(({ name }) => name === 'solar_lamp');
  assert.ok(material.pbrMetallicRoughness.baseColorTexture && material.emissiveTexture);
  assert.notEqual(material.pbrMetallicRoughness.baseColorTexture.index, material.emissiveTexture.index,
    'only the guides emit, while the full reference optic provides the daytime colour');
  assert.notEqual(lamp.material, body.material);
  assert.ok(lens.material.transparent && lens.material.opacity < .3, 'the lens is clear');
  for (const side of [-1, 1]) {
    const samples = [[.57, .682], [.71, .736], [.88, .797]].map(([x, y]) =>
      cast([body, lamp], [side * x, y, -4], [0, 0, 1]));
    assert.ok(samples.every(hit => hit?.object === lamp), `the fender leaves the ${side} optic exposed`);
    assert.ok(samples[2].uv.x - samples[0].uv.x > .45, `the ${side} optic uses the reference along its length`);
  }
  const before = [lamp.material.color.getHex(), lamp.material.emissive.getHex()];
  for (const paint of Object.values(PAINTS)) paintCarModel(car, paint);
  assert.deepEqual([lamp.material.color.getHex(), lamp.material.emissive.getHex()], before);
});

for (const [lod, url] of LODS) test(`${lod}: the flank stripes get a texel under 5 mm`, async () => {
  const body = (await loadSolar(url)).getObjectByName('body');
  const { position, uv } = body.geometry.attributes, index = body.geometry.index;
  const corner = [0, 1, 2].map(() => new Vector3()), edge = [new Vector3(), new Vector3()];
  let metres = 0, texels = 0;
  for (let i = 0; i < index.count; i += 3) {
    const at = [0, 1, 2].map(k => index.getX(i + k));
    at.forEach((vertex, k) => corner[k].fromBufferAttribute(position, vertex).applyMatrix4(body.matrixWorld));
    if (!corner.every(p => Math.abs(p.x) > .75 && Math.abs(p.z) < 1 && p.y > .2 && p.y < .9)) continue;
    metres += edge[0].subVectors(corner[1], corner[0]).cross(edge[1].subVectors(corner[2], corner[0])).length() / 2;
    const [u, v] = [0, 1].map(axis => at.map(vertex => uv.getComponent(vertex, axis) * SOLAR.budgets.textureMaxPx));
    texels += Math.abs((u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0])) / 2;
  }
  const size = 1000 * Math.sqrt(metres / texels);
  assert.ok(metres > 1 && size < 5, `${metres.toFixed(2)} m2 at ${size.toFixed(2)} mm a texel`);
});

for (const [lod, url] of LODS) test(`${lod}: no loose stud stands on the windows`, async () => {
  const parent = new Map(), corners = [];
  const root = key => { while (parent.get(key) !== key) key = parent.get(key); return key; };
  const triangles = worldTriangles((await loadSolar(url)).getObjectByName('body'));
  for (let i = 0; i < triangles.length; i += 9) {
    const keys = [0, 3, 6].map(k => {
      const point = triangles.slice(i + k, i + k + 3), key = point.map(v => Math.round(v * 5000)).join();
      if (!parent.has(key)) { parent.set(key, key); corners.push([key, point]); }
      return key;
    });
    for (const key of keys.slice(1)) parent.set(root(key), root(keys[0]));
  }
  const islands = Map.groupBy(corners, ([key]) => root(key));
  const studs = [...islands.values()].map(island => island.map(([, point]) => point)).filter(points =>
    points.every(([, height]) => height > .9)
    && [0, 1, 2].every(axis => Math.max(...points.map(p => p[axis])) - Math.min(...points.map(p => p[axis])) < .015));
  assert.equal(studs.length, 0, `white spots at ${studs.map(([p]) => p.map(v => v.toFixed(2))).join(' | ')}`);
});

test('the editable master holds no path from the machine that built it', () => {
  const master = readFileSync(new URL('../assets-src/cars/solar-vortex-gt/solar-vortex-gt.blend', import.meta.url), 'latin1');
  assert.doesNotMatch(master, /\/(?:Users|home|Documents|\.claude)\/|:\\Users\\/);
});

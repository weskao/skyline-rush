// The Solar Vortex GT's lamps and flank paint. The scan had its headlights painted into the body atlas, and 8 mm texels
// that smeared the stripes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { LODS, SOLAR, loadSolar } from './helpers/solar-cockpit.js';
import { PAINTS, paintCarModel } from '../src/appearance.ts';

for (const [lod, url] of LODS) test(`${lod}: each headlight has white blades and an amber corner behind a clear lens, outside the paint`, async () => {
  const car = await loadSolar(url), lamp = car.getObjectByName('headlamp'), lens = car.getObjectByName('headlamp_lens');
  assert.ok(lamp?.isMesh && lens?.isMesh, 'one lit mesh and one lens');
  assert.ok(lamp.material.map && lamp.material.emissiveMap, 'both colours light up from the lamp\'s own texture');
  assert.notEqual(lamp.material, car.getObjectByName('body').material);
  assert.ok(lens.material.transparent && lens.material.opacity < .3, 'the lens is clear');
  // Left half of the lamp texture is white, right half amber (GLOW in lamps.py).
  const { position, uv } = lamp.geometry.attributes, count = {}, box = {}, p = new Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(lamp.matrixWorld);
    const key = `${p.x < 0 ? 'left' : 'right'} ${uv.getX(i) < .5 ? 'white' : 'amber'}`;
    count[key] = (count[key] ?? 0) + 1;
    const [lo, hi] = box[key] ??= [Infinity, -Infinity];
    box[key] = [Math.min(lo, Math.abs(p.x)), Math.max(hi, Math.abs(p.x))];
  }
  for (const side of ['left', 'right']) {
    assert.ok(count[`${side} white`] > 20 && count[`${side} amber`] > 5, `${side}: ${JSON.stringify(count)}`);
    const [inner, outer] = box[`${side} white`];
    assert.ok(outer - inner > .3, `${side}: the blades run ${(outer - inner).toFixed(2)} m along the lens`);
    assert.ok(box[`${side} amber`][0] > .85, `${side}: amber sits in the outer corner`);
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

test('the editable master holds no path from the machine that built it', () => {
  const master = readFileSync(new URL('../assets-src/cars/solar-vortex-gt/solar-vortex-gt.blend', import.meta.url), 'latin1');
  assert.doesNotMatch(master, /\/(?:Users|home|Documents|\.claude)\/|:\\Users\\/);
});

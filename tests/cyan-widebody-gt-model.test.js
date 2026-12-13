import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { checkGlb, summarize, parseGlb } from '../scripts/assets/check-glb.mjs';
import { rearPortsOf, pivotOf } from '../src/rear-ports.ts';

const entry = MODEL_MANIFEST['cyan-widebody-gt'];
const urls = [entry.url, entry.lods[0].url];
const read = url => readFileSync(new URL('../public/' + url, import.meta.url));

for (const [i, url] of urls.entries()) {
  test(`Cyan GT ${i ? 'low' : 'high'}: GLB contract, four ring lights, and exhaust VFX at two separate pairs`, async () => {
    const bytes = read(url);
    assert.deepEqual(checkGlb(await summarize(bytes), entry), []);
    const { scene } = await parseGlb(bytes);
    const nozzles = [1, 2, 3, 4].map(n => scene.getObjectByName('nozzle_rear_0' + n));
    const at = nozzles.map(n => pivotOf(n, scene));
    assert.equal(at.length, 4);
    assert.ok(at[0][0] < at[1][0] && at[1][0] < -.6 && at[2][0] > .6 && at[2][0] < at[3][0]);
    assert.ok(Math.abs(at[0][0] + at[3][0]) < 1e-4 && Math.abs(at[1][0] + at[2][0]) < 1e-4);
    assert.ok(at.every(p => Math.abs(p[1] - .38) < 1e-4 && Math.abs(p[2] - 2.48) < 1e-4));
    const ports = rearPortsOf(scene);
    assert.equal(ports.length, 4);
    ports.forEach((port, j) => assert.ok(Math.abs(port.position[0] - ports[0].position[0] - (at[j][0] - at[0][0])) < 1e-4));
    for (let n = 1; n <= 4; n++) assert.ok(scene.getObjectByName('tail_ring_0' + n)?.isMesh);
    const wheels = { fl: [-1.05,.46,-1.35], fr: [1.05,.46,-1.35], rl: [-1.05,.46,1.42], rr: [1.05,.46,1.42] };
    for (const [side, expected] of Object.entries(wheels)) {
      const wheel = scene.getObjectByName('wheel_' + side);
      assert.ok(wheel.getObjectByName('wheel_' + side + '_spin'));
      pivotOf(wheel, scene).forEach((v, axis) => assert.ok(Math.abs(v - expected[axis]) < 1e-4));
    }
  });
}

test('mobile GLB is independently simplified and smaller', async () => {
  const high = await summarize(read(urls[0])), low = await summarize(read(urls[1]));
  assert.ok(low.triangles < high.triangles * .6);
  assert.ok(low.bytes < high.bytes * .7);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { checkGlb, summarize, parseGlb } from '../scripts/assets/check-glb.mjs';
import { rearPortsOf, pivotOf } from '../src/rear-ports.ts';
import { doorPose, GARAGE_DOOR_MODELS, partitionDoor } from '../src/roadster-doors.ts';
import { addPlayerCarTrim } from '../src/player-car-appearance.ts';

const entry = MODEL_MANIFEST['cyan-widebody-gt'];
const urls = [entry.url, entry.lods[0].url];
const read = url => readFileSync(new URL('../public/' + url, import.meta.url));

for (const [i, url] of urls.entries()) {
  test(`Cyan GT ${i ? 'low' : 'high'}: GLB contract, four ring lights, and exhaust VFX at two separate pairs`, async () => {
    const bytes = read(url);
    const summary = await summarize(bytes);
    assert.deepEqual(checkGlb(summary, entry), []);
    assert.deepEqual(summary.usedMaterials.sort(), [...entry.materials].sort());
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
    addPlayerCarTrim(scene, entry.id);
    let draws = 0;
    scene.traverseVisible(node => { if (node.isMesh) draws++; });
    assert.equal(draws, 55, 'the closed car retains its draw count');
  });

  test(`Cyan GT ${i ? 'low' : 'high'}: the upper front edge clears the fixed skin as it starts to open`, async () => {
    const { scene } = await parseGlb(read(url));
    scene.updateMatrixWorld(true);
    const { fit, meshes } = GARAGE_DOOR_MODELS.get(entry.id);
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const parts = meshes.map(name => {
      const mesh = scene.getObjectByName(name);
      const split = partitionDoor(mesh.geometry, mesh.matrixWorld, fit);
      const fixed = new Mesh(split.shell, material);
      fixed.matrixAutoUpdate = false;
      fixed.matrix.copy(mesh.matrixWorld);
      fixed.updateMatrixWorld(true);
      return { ...split, fixed };
    });
    const fixed = parts.map(part => part.fixed);
    const point = new Vector3(), ray = new Raycaster(undefined, undefined, .005, .08);
    try {
      for (const [side, key] of [[-1, 'left'], [1, 'right']]) {
        const rest = doorPose(side, 0, fit), open = doorPose(side, .05, fit);
        const full = doorPose(side, 1, fit);
        const out = new Vector3(side, 0, 0);
        let sampled = 0;
        let minPinClearance = Infinity;
        for (const part of parts) {
          const vertices = part[key].getAttribute('position');
          for (let v = 0; v < vertices.count; v++) {
            point.fromBufferAttribute(vertices, v).applyMatrix4(part.fixed.matrixWorld);
            const restZ = point.z;
            const fullZ = point.clone().sub(rest.position).applyQuaternion(full.quaternion).add(full.position).z;
            minPinClearance = Math.min(minPinClearance, restZ - rest.position.z, fullZ - full.position.z);
            if (point.y < .95 || point.y > 1.03 || point.z > fit.frontZ + fit.frontSlope * (point.y - fit.sillY) + .06) continue;
            sampled++;
            point.sub(rest.position).applyQuaternion(open.quaternion).add(open.position);
            ray.set(point, out);
            const [skin] = ray.intersectObjects(fixed, false);
            assert.ok(!skin, `front edge ${skin?.distance.toFixed(3)} m under the fixed skin at y ${point.y.toFixed(2)} z ${point.z.toFixed(2)} (travel 0.05)`);
          }
        }
        assert.ok(sampled > 0, 'upper front edge is present on both doors');
        // A fixed yaw through less than 180° cannot reach forward of the pin if both endpoints stay behind it.
        assert.ok(minPinClearance > 0, `door skin stays behind the pin on side ${side}`);
      }
    } finally {
      material.dispose();
      parts.forEach(({ shell, left, right }) => [shell, left, right].forEach(geometry => geometry.dispose()));
    }
  });
}

test('mobile GLB is independently simplified and smaller', async () => {
  const high = await summarize(read(urls[0])), low = await summarize(read(urls[1]));
  assert.ok(low.triangles < high.triangles * .6);
  assert.ok(low.bytes < high.bytes * .7);
});

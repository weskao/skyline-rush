// The two side-street vehicles use a separate instanced stage and shipped GLBs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CAR_REFLECTION, outdoorCarRoughness } from '../src/car-reflections.ts';
import { createTrafficVehiclePool } from '../src/tokyo-traffic-models.ts';
import { createTokyoBackgroundTraffic } from '../src/tokyo-background-traffic.ts';
import { trackFrame } from '../src/track-paths.ts';
import { TRAFFIC_VEHICLES } from '../src/tokyo-traffic-vehicles.ts';
import { isLightSource } from '../src/wet-reflection.ts';

const BASE = 'https://game.test/', BUS = TRAFFIC_VEHICLES['tokyo-bus'];
const bounds = JSON.parse(readFileSync(new URL('../assets-src/tokyo-bus/bounds.json', import.meta.url), 'utf8'));
const triangles = geometry => (geometry.index ?? geometry.attributes.position).count / 3;
const response = body => ({ ok: true, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) });
/** Serves public/ from disk and records every URL; `gate[url]` holds a response back until it is called. */
function disk(missing = () => false) {
  const calls = [], gate = {};
  const fetch = async url => {
    calls.push(url.slice(BASE.length));
    if (missing(url)) return { ok: false };
    const body = readFileSync(new URL(`../public/${url.slice(BASE.length)}`, import.meta.url));
    if (url in gate) await new Promise(resolve => { gate[url] = resolve; });
    return response(body);
  };
  return { fetch, calls, gate };
}
const fleetOf = (source = disk(), count = 1) => createTrafficVehiclePool(new THREE.Scene(), count, { baseUrl: BASE, fetch: source.fetch });
function draw(fleet, kinds, quality = 'high', motion) {
  fleet.begin(quality);
  kinds.forEach((kind, i) => fleet.add(kind, new THREE.Matrix4().makeTranslation(0, 0, -i * 20), motion));
  fleet.end();
}
const drawnOf = (fleet, id) => fleet.group.children.filter(mesh => mesh.visible && mesh.name.startsWith(`${id}:`));
const geometryBox = geometry => {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return geometry.boundingBox;
};
const boxOf = meshes => meshes.reduce((box, mesh) => box.union(geometryBox(mesh.geometry)), new THREE.Box3());
const near = (actual, expected, tolerance, label) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} vs ${expected}`);

test('only a standard Tokyo race shows the background traffic stage', async () => {
  const source = disk(), fleet = createTokyoBackgroundTraffic(new THREE.Scene(), { baseUrl: BASE, fetch: source.fetch });
  await fleet.prefetch('coast', 'high');
  fleet.update('coast', 630, 'high', 1, false, false);
  assert.equal(fleet.group.visible, false);
  fleet.update('tokyo', 630, 'high', 1, false, true);
  assert.equal(fleet.group.visible, false);
  fleet.update('tokyo', 0, 'high', 1, false, false);
  assert.equal(fleet.group.visible, false);
  assert.deepEqual(source.calls, []);
});

for (const vehicle of Object.values(TRAFFIC_VEHICLES)) test(`${vehicle.id}: the stand-in is built from the definition and stands on its tyres`, async () => {
  const fleet = fleetOf(disk(() => true));
  draw(fleet, [vehicle.id]);
  await fleet.settled();
  draw(fleet, [vehicle.id]);
  const meshes = drawnOf(fleet, vehicle.id), size = boxOf(meshes).getSize(new THREE.Vector3()), box = boxOf(meshes);
  near(box.min.y, 0, 1e-6, 'tyres touch the road');
  near(size.x, vehicle.width, 0.1, 'width'); near(size.y, vehicle.height, 0.1, 'height'); near(size.z, vehicle.length, 0.1, 'length');
  near(box.min.z, -vehicle.body.front, 0.05, 'nose at the hull front'); near(box.max.z, vehicle.body.rear, 0.05, 'tail at the hull rear');
  assert.equal(meshes.filter(isLightSource).length, 3, 'headlamps, tail lamps and cabin or roof sign use the lamp layer');
  assert.ok(meshes.filter(mesh => !isLightSource(mesh)).every(mesh => mesh.material.type === 'MeshStandardMaterial'));
  assert.ok(meshes.every(mesh => mesh.count === 1 && mesh.isInstancedMesh));
});

test('each vehicle kind draws at its supplied pose in a bounded pool', () => {
  const fleet = fleetOf(disk(() => true), 2), matrix = new THREE.Matrix4();
  draw(fleet, ['tokyo-bus', 'tokyo-taxi', 'tokyo-bus']);
  for (const mesh of drawnOf(fleet, 'tokyo-bus')) {
    assert.equal(mesh.count, 2);
    mesh.getMatrixAt(0, matrix);
    near(matrix.elements[14], 0, 0, 'first bus placement');
    mesh.getMatrixAt(1, matrix);
    near(matrix.elements[14], -40, 0, 'second bus placement');
  }
  assert.ok(drawnOf(fleet, 'tokyo-taxi').every(mesh => mesh.count === 1));
  draw(fleet, []);
  assert.ok(fleet.group.children.every(mesh => !mesh.visible && mesh.instanceMatrix.count === 2));
});

for (const [quality, file, flight] of [['low', 'tokyo-bus-low.glb', 496], ['medium', 'tokyo-bus.glb', 496], ['high', 'tokyo-bus.glb', 496], ['ultra', 'tokyo-bus.glb', 496]])
  test(`${quality}: the bus stand-in gives way to ${file}`, async () => {
    const source = disk(), fleet = fleetOf(source), envMap = new THREE.Texture();
    fleet.dress(envMap);
    draw(fleet, ['tokyo-bus'], quality);
    const standIn = drawnOf(fleet, 'tokyo-bus').map(mesh => mesh.geometry), disposed = new Set();
    for (const geometry of standIn) geometry.addEventListener('dispose', () => disposed.add(geometry));
    await fleet.settled();
    for (let frame = 0; frame < 3; frame++) draw(fleet, ['tokyo-bus'], quality);
    assert.deepEqual(source.calls, [`models/tokyo-bus/${file}`], 'one fetch, whatever the frame count');
    assert.equal(disposed.size, standIn.length, 'the stand-in geometry is released');
    const meshes = drawnOf(fleet, 'tokyo-bus'), box = boxOf(meshes);
    const { scene } = await (await import('../scripts/assets/check-glb.mjs')).parseGlb(readFileSync(new URL(`../public/models/tokyo-bus/${file}`, import.meta.url)));
    let total = 0;
    scene.traverse(object => { if (object.isMesh) total += triangles(object.geometry); });
    assert.equal(meshes.reduce((sum, mesh) => sum + triangles(mesh.geometry), 0), total - flight, 'every triangle but the hidden lift fans and nozzles');
    assert.ok(meshes.length <= 16, 'one bus draws within its lit and lamp slot budget');
    near(box.min.y, bounds.tyreBottom, 0.01, 'tyres on the road'); near(box.max.y, bounds.height, 0.02, 'height');
    assert.ok(-box.min.z >= bounds.front - 0.02 && -box.min.z < bounds.front + 0.5 && box.max.z >= bounds.rear - 0.02 && box.max.z < bounds.rear + 0.5, 'nose toward -Z, at the hull');
    const lamps = meshes.filter(isLightSource), lit = meshes.filter(mesh => !isLightSource(mesh));
    assert.equal(lamps.length, 6, 'headlamps, tail lights, destination board, cabin and two separate indicators');
    assert.ok(lamps.every(mesh => mesh.name.includes(':lamp')) && lit.every(mesh => mesh.name.includes(':lit')), 'a slot keeps its material class, so the wet-road tags stay right');
    for (const { material } of lit) {
      assert.equal(material.type, 'MeshStandardMaterial', 'the program the fleet warmed: no clear coat');
      assert.deepEqual([material.side, material.transparent, material.map, material.vertexColors], [THREE.FrontSide, false, null, false]);
      assert.deepEqual([material.envMap, material.envMapIntensity], [envMap, CAR_REFLECTION.intensity]);
    }
    near(Math.min(...lit.map(mesh => mesh.material.roughness)), outdoorCarRoughness(0.08), 1e-6, 'the glass is softened for outdoors once');
  });

test('a tier change swaps the LOD, and a load that arrives late never replaces a newer one', async () => {
  const source = disk(), fleet = fleetOf(source), low = `${BASE}models/tokyo-bus/tokyo-bus-low.glb`;
  source.gate[low] = null;
  draw(fleet, ['tokyo-bus'], 'low');
  draw(fleet, ['tokyo-bus'], 'high');
  await fleet.settled();
  draw(fleet, ['tokyo-bus'], 'high');
  const high = drawnOf(fleet, 'tokyo-bus').reduce((sum, mesh) => sum + triangles(mesh.geometry), 0);
  assert.equal(high, 4560);
  for (let turn = 0; turn < 20 && !source.gate[low]; turn++) await new Promise(setImmediate);
  source.gate[low]();
  await new Promise(resolve => setTimeout(resolve, 50));
  draw(fleet, ['tokyo-bus'], 'high');
  assert.equal(drawnOf(fleet, 'tokyo-bus').reduce((sum, mesh) => sum + triangles(mesh.geometry), 0), high, 'the stale low model is dropped');
  delete source.gate[low];
  draw(fleet, ['tokyo-bus'], 'low');
  await fleet.settled();
  draw(fleet, ['tokyo-bus'], 'low');
  assert.equal(drawnOf(fleet, 'tokyo-bus').reduce((sum, mesh) => sum + triangles(mesh.geometry), 0), 3394);
  assert.deepEqual(source.calls.map(url => url.split('/').pop()), ['tokyo-bus-low.glb', 'tokyo-bus.glb']);
});

test('a GLB that fails to load keeps the stand-in and is not fetched again every frame', async () => {
  const source = disk(() => true), fleet = fleetOf(source);
  draw(fleet, ['tokyo-bus', 'tokyo-taxi']);
  const before = [...drawnOf(fleet, 'tokyo-bus'), ...drawnOf(fleet, 'tokyo-taxi')].map(mesh => mesh.geometry);
  await fleet.settled();
  for (let frame = 0; frame < 5; frame++) draw(fleet, ['tokyo-bus', 'tokyo-taxi']);
  assert.deepEqual([...drawnOf(fleet, 'tokyo-bus'), ...drawnOf(fleet, 'tokyo-taxi')].map(mesh => mesh.geometry), before);
  assert.deepEqual(source.calls, ['models/tokyo-bus/tokyo-bus.glb', 'models/tokyo-taxi/tokyo-taxi.glb'], 'the taxi loads from its contract path');
});

test('disposal detaches and releases the fleet before a late GLB can dress it', async () => {
  const fleet = fleetOf();
  draw(fleet, ['tokyo-bus']);
  const before = drawnOf(fleet, 'tokyo-bus').map(mesh => mesh.geometry);
  const disposed = new Set();
  for (const geometry of before) geometry.addEventListener('dispose', () => disposed.add(geometry));
  fleet.dispose();
  await fleet.settled();
  assert.equal(fleet.group.parent, null);
  assert.equal(disposed.size, before.length);
});

test(`${BUS.id}: the drawn shell uses the calibrated envelope`, async () => {
  const fleet = fleetOf();
  draw(fleet, ['tokyo-bus']);
  await fleet.settled();
  draw(fleet, ['tokyo-bus']);
  const hull = drawnOf(fleet, 'tokyo-bus').find(mesh => mesh.material.name === 'bus_paint');
  hull.geometry.computeBoundingBox();
  near(-hull.geometry.boundingBox.min.z, BUS.body.front, 0.02, 'front'); near(hull.geometry.boundingBox.max.z, BUS.body.rear, 0.02, 'rear');
  near(hull.geometry.boundingBox.max.x, BUS.body.halfWidth, 0.02, 'half width');
});

const vehicleMatrix = (fleet, id, material) => {
  const mesh = drawnOf(fleet, id).find(part => part.material.name === material);
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(0, matrix);
  return matrix;
};

test('the prefetched decorative vehicles move on the first countdown frame and across GO', async () => {
  const source = disk(), stage = createTokyoBackgroundTraffic(new THREE.Scene(), { baseUrl: BASE, fetch: source.fetch });
  const parts = [['tokyo-bus', 'bus_paint'], ['tokyo-taxi', 'taxi_paint']];
  const frame = time => {
    stage.update('tokyo', 635, 'high', time, false, false);
    return parts.map(([id, material]) => new THREE.Vector3().setFromMatrixPosition(vehicleMatrix(stage, id, material)));
  };
  await stage.prefetch('tokyo', 'high');
  for (const start of [-3, -.016, 0]) {
    const from = frame(start), to = frame(start + .016);
    for (const [index, position] of from.entries()) {
      assert.ok(position.distanceTo(to[index]) > .005, 'motion already advances');
      assert.ok(position.distanceTo(to[index]) < .05, 'no warp during countdown or at GO');
    }
  }
  assert.equal(source.calls.length, 2, 'both models were ready for their first visible pose');
  frame(0);
  stage.update('tokyo', 635, 'high', 0, true, false);
  const calm = vehicleMatrix(stage, ...parts[0]).toArray();
  const localUp = new THREE.Vector3().setFromMatrixColumn(new THREE.Matrix4().fromArray(calm), 1);
  near(localUp.y, 1, 1e-6, 'reduced motion removes chassis pitch');
  stage.update('tokyo', 635, 'high', 14, true, false);
  assert.deepEqual(vehicleMatrix(stage, ...parts[0]).toArray(), calm);
});

test('every wheel and lamp stays inside the paved side-street envelope through the whole loop', async () => {
  const stage = createTokyoBackgroundTraffic(new THREE.Scene(), { baseUrl: BASE, fetch: disk().fetch });
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  await stage.prefetch('tokyo', 'high');
  for (const [id, at, side] of [['tokyo-bus', 632, -1], ['tokyo-taxi', 788, 1]]) {
    const { point: centre, right, forward } = trackFrame('tokyo', at, true);
    const cross = new THREE.Vector3().fromArray(right).multiplyScalar(side), ahead = new THREE.Vector3().fromArray(forward);
    for (let time = -3; time <= 37; time += .2) {
      stage.update('tokyo', at, 'high', time, false, false);
      const meshes = drawnOf(stage, id);
      assert.ok(meshes.length && meshes.length <= 15);
      for (const mesh of meshes) {
        mesh.getMatrixAt(0, matrix);
        const { min, max } = geometryBox(mesh.geometry);
        for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
          point.set(x, y, z).applyMatrix4(matrix).sub(centre);
          assert.ok(point.dot(cross) > 15 && point.dot(cross) < 48, `${id} lateral envelope at ${time}`);
          assert.ok(Math.abs(point.dot(ahead)) < 7, `${id} stays inside the mouth at ${time}`);
        }
      }
    }
  }
  stage.dispose();
});

test('bus hits the authored axle pivots while suspension and a direction lamp animate independently', async () => {
  const fleet = fleetOf(), bus = 'tokyo-bus';
  await fleet.preload('high');
  draw(fleet, [bus], 'high', { roll: 0, bounce: 0, pitch: 0, signal: null });
  const body = vehicleMatrix(fleet, bus, 'bus_paint');
  const tire = vehicleMatrix(fleet, bus, 'bus_tire');
  const board = drawnOf(fleet, bus).find(mesh => mesh.material.name === 'bus_led');
  assert.ok(board, 'the destination display stays on with indicators off');
  draw(fleet, [bus], 'high', { roll: .35, bounce: .015, pitch: -.003, signal: 'left' });
  assert.notDeepEqual(vehicleMatrix(fleet, bus, 'bus_paint'), body);
  assert.notDeepEqual(vehicleMatrix(fleet, bus, 'bus_tire'), tire);
  const left = drawnOf(fleet, bus).find(mesh => mesh !== board && mesh.material.name === 'bus_led');
  assert.ok(left && board.visible);
  draw(fleet, [bus], 'high', { roll: .35, bounce: .015, pitch: -.003, signal: 'right' });
  assert.ok(!left.visible && board.visible && drawnOf(fleet, bus).some(mesh => mesh !== board && mesh.material.name === 'bus_led'));
});

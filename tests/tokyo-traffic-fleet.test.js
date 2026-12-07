// A map's own traffic vehicles (Tokyo's bus and taxi) are drawn by a second instanced pool beside the shared traffic
// fleet: a stand-in built from the vehicle definition until its GLB arrives and whenever the load fails, the low GLB on
// the Low tier and the full one above it, in the material classes the fleet already warmed (no shader compiles when a
// model arrives mid-race). Cars without a `kind` keep the shared fleet exactly as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CAR_REFLECTION, outdoorCarRoughness } from '../src/car-reflections.ts';
import { createTrafficFleet } from '../src/traffic-fleet.ts';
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
const fleetOf = (source = disk(), count = 108) => createTrafficFleet(new THREE.Scene(), count, { baseUrl: BASE, fetch: source.fetch });
/** Shows cars 0..kinds.length-1 one car length apart and draws them; `kinds[i]` is that car's vehicle id, if any. */
function draw(fleet, kinds, quality = 'high') {
  fleet.cars.forEach((car, i) => { car.visible = i < kinds.length; car.position.set(0, 0, -i * 20); });
  fleet.sync(kinds.map(kind => (kind ? { kind } : {})), quality);
}
const drawnOf = (fleet, id) => fleet.vehicles.group.children.filter(mesh => mesh.visible && mesh.name.startsWith(`${id}:`));
const boxOf = meshes => meshes.reduce((box, mesh) => { mesh.geometry.computeBoundingBox(); return box.union(mesh.geometry.boundingBox); }, new THREE.Box3());
const near = (actual, expected, tolerance, label) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} vs ${expected}`);

test('world.js hands the race traffic and the graphics tier to the fleet, and dresses and disposes its vehicles', () => {
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.match(world, /trafficFleet\.sync\(race\.traffic, visual\.quality\)/);
  assert.match(world, /trafficFleet\.dress\(carEnvironment, renderer\)/);
  assert.match(world, /trafficFleet\.dispose\(\)/);
});

test('traffic without a kind never touches the vehicle pool or the network', () => {
  const source = disk(), fleet = fleetOf(source);
  draw(fleet, [undefined, undefined]);
  assert.equal(fleet.group.children.length, 21, 'the shared fleet keeps its 21 meshes');
  assert.equal(fleet.group.children.filter(mesh => mesh.visible).length, 14, 'styles 0 and 1 draw as before');
  assert.ok(fleet.vehicles.group.children.every(mesh => !mesh.visible));
  assert.ok(fleet.cars.slice(0, 2).every(car => car.scale.x === 0.96));
  assert.deepEqual(source.calls, [], 'no GLB is fetched on a map without its own vehicles');
});

for (const vehicle of Object.values(TRAFFIC_VEHICLES)) test(`${vehicle.id}: the stand-in is built from the definition and stands on its tyres`, async () => {
  const fleet = fleetOf(disk(() => true));
  draw(fleet, [vehicle.id]);
  await fleet.vehicles.settled();
  draw(fleet, [vehicle.id]);
  const meshes = drawnOf(fleet, vehicle.id), size = boxOf(meshes).getSize(new THREE.Vector3()), box = boxOf(meshes);
  near(box.min.y, 0, 1e-6, 'tyres touch the road');
  near(size.x, vehicle.width, 0.1, 'width'); near(size.y, vehicle.height, 0.1, 'height'); near(size.z, vehicle.length, 0.1, 'length');
  near(box.min.z, -vehicle.body.front, 0.05, 'nose at the collision front'); near(box.max.z, vehicle.body.rear, 0.05, 'tail at the collision rear');
  assert.equal(meshes.filter(isLightSource).length, 2, 'head and tail lamps mirror on the wet road');
  assert.ok(meshes.filter(mesh => !isLightSource(mesh)).every(mesh => mesh.material.type === 'MeshStandardMaterial'));
  assert.ok(meshes.every(mesh => mesh.count === 1 && mesh.isInstancedMesh));
});

test('a vehicle is drawn at its own size in the vehicle pool and leaves the shared fleet to the other cars', () => {
  const fleet = fleetOf(disk(() => true)), matrix = new THREE.Matrix4();
  draw(fleet, ['tokyo-bus', undefined, 'tokyo-taxi', 'tokyo-bus', undefined]); // ordinary cars 1 and 4: styles 1 and 1
  assert.deepEqual([0, 1, 2, 3, 4].map(i => fleet.cars[i].scale.x), [1, 0.96, 1, 1, 0.96]);
  for (const mesh of drawnOf(fleet, 'tokyo-bus')) {
    assert.equal(mesh.count, 2);
    [0, 3].forEach((car, slot) => { mesh.getMatrixAt(slot, matrix); assert.deepEqual(matrix.toArray(), fleet.cars[car].matrix.toArray().map(Math.fround)); });
  }
  assert.ok(drawnOf(fleet, 'tokyo-taxi').length > 0 && drawnOf(fleet, 'tokyo-taxi').every(mesh => mesh.count === 1));
  const shared = fleet.group.children.filter(mesh => mesh.visible);
  assert.ok(shared.length === 7 && shared.every(mesh => mesh.name.startsWith('1:') && mesh.count === 2), 'only the two ordinary cars');
  draw(fleet, [undefined]);
  assert.equal(fleet.cars[0].scale.x, 0.96, 'the pose returns to an ordinary car on the next map');
  assert.ok(fleet.vehicles.group.children.every(mesh => !mesh.visible));
  assert.ok(fleet.vehicles.group.children.every(mesh => mesh.instanceMatrix.count === 36), 'a vehicle has the shared pool size, no count of its own');
});

for (const [quality, file, flight] of [['low', 'tokyo-bus-low.glb', 496], ['medium', 'tokyo-bus.glb', 496], ['high', 'tokyo-bus.glb', 496], ['ultra', 'tokyo-bus.glb', 496]])
  test(`${quality}: the bus stand-in gives way to ${file}`, async () => {
    const source = disk(), fleet = fleetOf(source), envMap = new THREE.Texture();
    fleet.dress(envMap);
    draw(fleet, ['tokyo-bus'], quality);
    const standIn = drawnOf(fleet, 'tokyo-bus').map(mesh => mesh.geometry), disposed = new Set();
    for (const geometry of standIn) geometry.addEventListener('dispose', () => disposed.add(geometry));
    await fleet.vehicles.settled();
    for (let frame = 0; frame < 3; frame++) draw(fleet, ['tokyo-bus'], quality);
    assert.deepEqual(source.calls, [`models/tokyo-bus/${file}`], 'one fetch, whatever the frame count');
    assert.equal(disposed.size, standIn.length, 'the stand-in geometry is released');
    const meshes = drawnOf(fleet, 'tokyo-bus'), box = boxOf(meshes);
    const { scene } = await (await import('../scripts/assets/check-glb.mjs')).parseGlb(readFileSync(new URL(`../public/models/tokyo-bus/${file}`, import.meta.url)));
    let total = 0;
    scene.traverse(object => { if (object.isMesh) total += triangles(object.geometry); });
    assert.equal(meshes.reduce((sum, mesh) => sum + triangles(mesh.geometry), 0), total - flight, 'every triangle but the hidden lift fans and nozzles');
    assert.equal(meshes.length, 9, 'six lit materials and three lamps: nine draw calls for every bus in view');
    near(box.min.y, bounds.tyreBottom, 0.01, 'tyres on the road'); near(box.max.y, bounds.height, 0.02, 'height');
    assert.ok(-box.min.z >= bounds.front - 0.02 && -box.min.z < bounds.front + 0.5 && box.max.z >= bounds.rear - 0.02 && box.max.z < bounds.rear + 0.5, 'nose toward -Z, at the collision box');
    const lamps = meshes.filter(isLightSource), lit = meshes.filter(mesh => !isLightSource(mesh));
    assert.equal(lamps.length, 3, 'headlamps, tail lights and the LED destination board are light sources');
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
  await fleet.vehicles.settled();
  draw(fleet, ['tokyo-bus'], 'high');
  const high = drawnOf(fleet, 'tokyo-bus').reduce((sum, mesh) => sum + triangles(mesh.geometry), 0);
  assert.equal(high, 4400);
  for (let turn = 0; turn < 20 && !source.gate[low]; turn++) await new Promise(setImmediate);
  source.gate[low]();
  await new Promise(resolve => setTimeout(resolve, 50));
  draw(fleet, ['tokyo-bus'], 'high');
  assert.equal(drawnOf(fleet, 'tokyo-bus').reduce((sum, mesh) => sum + triangles(mesh.geometry), 0), high, 'the stale low model is dropped');
  delete source.gate[low];
  draw(fleet, ['tokyo-bus'], 'low');
  await fleet.vehicles.settled();
  draw(fleet, ['tokyo-bus'], 'low');
  assert.equal(drawnOf(fleet, 'tokyo-bus').reduce((sum, mesh) => sum + triangles(mesh.geometry), 0), 3234);
  assert.deepEqual(source.calls.map(url => url.split('/').pop()), ['tokyo-bus-low.glb', 'tokyo-bus.glb', 'tokyo-bus-low.glb']);
});

test('a GLB that fails to load keeps the stand-in and is not fetched again every frame', async () => {
  const source = disk(() => true), fleet = fleetOf(source);
  draw(fleet, ['tokyo-bus', 'tokyo-taxi']);
  const before = [...drawnOf(fleet, 'tokyo-bus'), ...drawnOf(fleet, 'tokyo-taxi')].map(mesh => mesh.geometry);
  await fleet.vehicles.settled();
  for (let frame = 0; frame < 5; frame++) draw(fleet, ['tokyo-bus', 'tokyo-taxi']);
  assert.deepEqual([...drawnOf(fleet, 'tokyo-bus'), ...drawnOf(fleet, 'tokyo-taxi')].map(mesh => mesh.geometry), before);
  assert.deepEqual(source.calls, ['models/tokyo-bus/tokyo-bus.glb', 'models/tokyo-taxi/tokyo-taxi.glb'], 'the taxi loads from its contract path');
});

test('a disposed fleet takes no late model', async () => {
  const source = disk(), fleet = fleetOf(source);
  draw(fleet, ['tokyo-bus']);
  const before = drawnOf(fleet, 'tokyo-bus').map(mesh => mesh.geometry);
  fleet.dispose();
  await fleet.vehicles.settled();
  assert.deepEqual(fleet.vehicles.group.children.filter(mesh => mesh.name.startsWith('tokyo-bus:lit')).slice(0, 4).map(mesh => mesh.geometry), before.slice(0, 4));
});

test(`${BUS.id}: the drawn nose and tail are the collision box the player meets`, async () => {
  const fleet = fleetOf();
  draw(fleet, ['tokyo-bus']);
  await fleet.vehicles.settled();
  const hull = fleet.vehicles.group.children.find(mesh => mesh.name === 'tokyo-bus:lit0');
  hull.geometry.computeBoundingBox();
  near(-hull.geometry.boundingBox.min.z, BUS.body.front, 0.02, 'front'); near(hull.geometry.boundingBox.max.z, BUS.body.rear, 0.02, 'rear');
  near(hull.geometry.boundingBox.max.x, BUS.body.halfWidth, 0.02, 'half width');
});

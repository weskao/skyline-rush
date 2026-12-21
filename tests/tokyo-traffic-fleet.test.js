// Moving and parked Tokyo vehicles share the shipped GLBs and instanced pool.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { CAR_REFLECTION, outdoorCarRoughness } from '../src/car-reflections.ts';
import { createTrafficVehiclePool } from '../src/tokyo-traffic-models.ts';
import { createTokyoBackgroundTraffic } from '../src/tokyo-background-traffic.ts';
import { trackFrame } from '../src/track-paths.ts';
import { TRAFFIC_VEHICLES } from '../src/tokyo-traffic-vehicles.ts';
import { isLightSource } from '../src/wet-reflection.ts';

// GLTFLoader passes embedded Basis images as blob URLs. Browser specs exercise the real transcoder.
globalThis.self ??= globalThis;
const loadKtx2 = async () => ({ load: (_url, resolve) => resolve(new THREE.Texture()) });

const BASE = 'https://game.test/', BUS = TRAFFIC_VEHICLES['tokyo-bus'];
const bounds = JSON.parse(readFileSync(new URL('../assets-src/tokyo-bus/bounds.json', import.meta.url), 'utf8'));
const parseBus = file => parseGlb(readFileSync(new URL(`../public/models/tokyo-bus/${file}`, import.meta.url)));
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
const fleetOf = (source = disk(), count = 1) => createTrafficVehiclePool(new THREE.Scene(), count, { baseUrl: BASE, fetch: source.fetch, loadKtx2 });
const EYE = new THREE.Vector3(0, 3, 12); // a chase camera close enough that every drawn bus wears LOD0
function draw(fleet, kinds, quality = 'high', motion) {
  fleet.begin(quality, EYE);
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

function parking(source = disk()) {
  const scene = new THREE.Scene(), world = new THREE.Group(), layer = new THREE.Group();
  scene.add(world); world.add(layer);
  const fleet = createTrafficVehiclePool(scene, 2, { baseUrl: BASE, fetch: source.fetch, loadKtx2 });
  const stage = createTokyoBackgroundTraffic(layer, fleet);
  const render = (id, at, endless = false) => {
    stage.update(id, at, endless); fleet.begin('high'); stage.draw(); fleet.end();
  };
  return { stage, render, fleet, world };
}

test('roadside copies never appear on another track, Endless, or after the World Tour scene is hidden', async () => {
  const source = disk(), { stage, render, fleet, world } = parking(source);
  await stage.prefetch('coast', 'high');
  for (const [id, at, endless] of [['coast', 630, false], ['tokyo', 630, true], ['tokyo', 0, false]]) {
    render(id, at, endless);
    assert.ok(!fleet.group.children.some(mesh => mesh.visible));
  }
  assert.deepEqual(source.calls, []);
  await stage.prefetch('tokyo', 'high');
  render('tokyo', 630);
  assert.ok(fleet.group.children.some(mesh => mesh.visible));
  world.visible = false;
  fleet.begin('high'); stage.draw(); fleet.end();
  assert.ok(!fleet.group.children.some(mesh => mesh.visible));
});

test('the roadside fleet preloads the additional Medium taxi model after switching from High', async () => {
  const source = disk(), { stage, fleet } = parking(source);
  try {
    await stage.prefetch('tokyo', 'high');
    assert.deepEqual(source.calls.slice().sort(), [
      'models/tokyo-bus/tokyo-bus-low.glb',
      'models/tokyo-bus/tokyo-bus.glb',
      'models/tokyo-taxi/tokyo-taxi.glb',
    ]);
    const previousFetches = source.calls.length;
    const pending = stage.prefetch('tokyo', 'medium');
    assert.equal(stage.pending('tokyo', 'medium'), true);
    assert.equal(stage.pending('tokyo', 'high'), false);
    assert.equal(stage.prefetch('tokyo', 'medium'), pending);
    await pending;
    assert.equal(stage.pending('tokyo', 'medium'), false);
    assert.deepEqual(source.calls.slice(previousFetches), ['models/tokyo-taxi/tokyo-taxi-low.glb']);
  } finally { fleet.dispose(); }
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

test('Medium renders distant Tokyo taxis with the shipped low LOD while keeping a close taxi detailed', async () => {
  const source = disk(), fleet = fleetOf(source, 2);
  const close = new THREE.Matrix4().makeTranslation(1, 2, -20);
  const far = new THREE.Matrix4().makeTranslation(1, 2, -165);
  const render = quality => {
    fleet.begin(quality);
    fleet.add('tokyo-taxi', close);
    fleet.add('tokyo-taxi', far);
    fleet.end();
  };
  const at = (pose) => {
    let total = 0;
    const instance = new THREE.Matrix4();
    for (const mesh of fleet.group.children) if (mesh.visible) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, instance);
        if (instance.equals(pose)) total += triangles(mesh.geometry);
      }
    }
    return total;
  };
  try {
    render('high');
    await fleet.settled();
    render('high');
    const detailed = at(close);
    assert.ok(detailed > 0);
    assert.equal(at(far), detailed);
    render('medium');
    await fleet.settled();
    render('medium');
    assert.equal(at(close), detailed);
    const budget = at(far);
    const distantMeshes = drawnOf(fleet, 'tokyo-taxi-low');
    assert.ok(budget > 0 && budget <= 5600, `the opening traffic budget needs at most 5600 triangles per distant taxi, got ${budget}`);
    assert.ok(distantMeshes.some(mesh => mesh.material.name === 'taxi_rim'), 'hubcaps keep a bright wheel centre');
    assert.ok(distantMeshes.some(mesh => mesh.material.name === 'taxi_sign' && isLightSource(mesh)), 'the roof sign is still lit');
    const distantWheels = boxOf(distantMeshes.filter(mesh => mesh.material.name === 'taxi_tire'));
    render('low');
    await fleet.settled();
    render('low');
    assert.ok(at(close) > budget, 'Low keeps the regular low asset for close traffic');
    assert.equal(at(far), at(close));
    const lowWheels = boxOf(drawnOf(fleet, 'tokyo-taxi').filter(mesh => mesh.material.name === 'taxi_tire'));
    for (const end of ['min', 'max']) for (const axis of ['x', 'y', 'z']) {
      near(distantWheels[end][axis], lowWheels[end][axis], .001, 'distant tyres keep the original wheel stance');
    }
    assert.deepEqual(source.calls.sort(), ['models/tokyo-taxi/tokyo-taxi-low.glb', 'models/tokyo-taxi/tokyo-taxi.glb']);
  } finally { fleet.dispose(); }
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
    const files = quality === 'low' ? [file] : [file, 'tokyo-bus-low.glb']; // Medium and up also fetch LOD1 for far buses
    assert.deepEqual(source.calls, files.map(name => `models/tokyo-bus/${name}`), 'one fetch per LOD, whatever the frame count');
    assert.equal(disposed.size, standIn.length, 'the stand-in geometry is released');
    const meshes = drawnOf(fleet, 'tokyo-bus'), box = boxOf(meshes);
    const { scene } = await parseBus(file);
    let total = 0;
    scene.traverse(object => { if (object.isMesh) total += triangles(object.geometry); });
    assert.equal(meshes.reduce((sum, mesh) => sum + triangles(mesh.geometry), 0), total - flight, 'every triangle but the hidden lift fans and nozzles');
    assert.ok(meshes.length <= (quality === 'low' ? 16 : 27), 'one bus draws within its per-LOD slot budget');
    near(box.min.y, bounds.tyreBottom, 0.01, 'tyres on the road'); near(box.max.y, bounds.height, 0.02, 'height');
    assert.ok(-box.min.z >= bounds.front - 0.02 && -box.min.z < bounds.front + 0.5 && box.max.z >= bounds.rear - 0.02 && box.max.z < bounds.rear + 0.5, 'nose toward -Z, at the hull');
    const lamps = meshes.filter(isLightSource), lit = meshes.filter(mesh => !isLightSource(mesh));
    const glass = lit.find(mesh => mesh.material.name === (quality === 'low' ? 'bus_glass_dark' : 'bus_glass'))?.material;
    assert.ok(glass, 'the authored glazing is present');
    if (quality === 'low') assert.ok(!glass.transparent && glass.depthWrite, 'opaque Low glass writes depth');
    else assert.ok(glass.transparent && glass.opacity < 0.5 && !glass.depthWrite, 'instancing preserves the pane blend');
    const mirror = lit.find(mesh => mesh.material.name === 'bus_mirror')?.material;
    assert.ok(mirror?.envMap === envMap && mirror.metalness > 0.8, 'the mirror uses the dressed environment');

    assert.equal(lamps.length, quality === 'low' ? 6 : 7, 'shared lighting, one board group, and near-only cabin lights');
    assert.ok(lamps.every(mesh => mesh.name.includes(':lamp')) && lit.every(mesh => mesh.name.includes(':lit')), 'a slot keeps its material class, so the wet-road tags stay right');
    for (const { material } of lit) {
      assert.equal(material.type, 'MeshStandardMaterial', 'the program the fleet warmed: no clear coat');
      assert.equal(material.side, THREE.FrontSide);
      assert.equal(material.transparent, ['bus_glass', 'bus_lens'].includes(material.name));
      assert.equal(!!material.map, material.name === 'bus_seat');
      assert.equal(material.vertexColors, false);
      assert.deepEqual([material.envMap, material.envMapIntensity], [envMap, CAR_REFLECTION.intensity]);
    }
    near(mirror.roughness, outdoorCarRoughness(0.095), 1e-6, 'the mirror is softened for outdoors once');
  });

test('a tier change swaps the LOD, and a load that arrives late never replaces a newer one', async () => {
  // LOD0 waits on both files above Low, so the late load held back here is LOD0's own file.
  const source = disk(), fleet = fleetOf(source), high = `${BASE}models/tokyo-bus/tokyo-bus.glb`;
  const sum = () => drawnOf(fleet, 'tokyo-bus').reduce((total, mesh) => total + triangles(mesh.geometry), 0);
  const lod0 = (await lodTriangles('tokyo-bus.glb', new Set())).split.own, lod1 = (await lodTriangles('tokyo-bus-low.glb', new Set())).split.own;
  source.gate[high] = null;
  draw(fleet, ['tokyo-bus'], 'high');
  draw(fleet, ['tokyo-bus'], 'low');
  await fleet.settled();
  draw(fleet, ['tokyo-bus'], 'low');
  assert.equal(sum(), lod1);
  for (let turn = 0; turn < 20 && !source.gate[high]; turn++) await new Promise(setImmediate);
  source.gate[high]();
  await new Promise(resolve => setTimeout(resolve, 50));
  draw(fleet, ['tokyo-bus'], 'low');
  assert.equal(sum(), lod1, 'the stale LOD0 model is dropped');
  delete source.gate[high];
  draw(fleet, ['tokyo-bus'], 'high');
  await fleet.settled();
  draw(fleet, ['tokyo-bus'], 'high');
  assert.equal(sum(), lod0, 'a near bus wears all of LOD0');
  assert.deepEqual(source.calls.map(url => url.split('/').pop()), ['tokyo-bus.glb', 'tokyo-bus-low.glb']);
});

test('a GLB that fails to load keeps the stand-in and is not fetched again every frame', async () => {
  const source = disk(() => true), fleet = fleetOf(source);
  draw(fleet, ['tokyo-bus', 'tokyo-taxi']);
  const before = [...drawnOf(fleet, 'tokyo-bus'), ...drawnOf(fleet, 'tokyo-taxi')].map(mesh => mesh.geometry);
  await fleet.settled();
  for (let frame = 0; frame < 5; frame++) draw(fleet, ['tokyo-bus', 'tokyo-taxi']);
  assert.deepEqual([...drawnOf(fleet, 'tokyo-bus'), ...drawnOf(fleet, 'tokyo-taxi')].map(mesh => mesh.geometry), before);
  assert.deepEqual(source.calls, ['models/tokyo-bus/tokyo-bus.glb', 'models/tokyo-bus/tokyo-bus-low.glb', 'models/tokyo-taxi/tokyo-taxi.glb'], 'the taxi loads from its contract path');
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

test(`${BUS.id}: the drawn shell preserves the authored envelope including the bumper overhang`, async () => {
  const fleet = fleetOf();
  draw(fleet, ['tokyo-bus']);
  await fleet.settled();
  draw(fleet, ['tokyo-bus']);
  const hull = drawnOf(fleet, 'tokyo-bus').find(mesh => mesh.material.name === 'bus_paint');
  hull.geometry.computeBoundingBox();
  const { scene } = await parseBus('tokyo-bus.glb');
  const shell = new THREE.Box3().setFromObject(scene.getObjectByName('body'));
  shell.expandByObject(scene.getObjectByName('bumpers'));
  const drawn = hull.geometry.boundingBox;
  near(drawn.min.z, shell.min.z, 0.002, 'front including bumper');
  near(drawn.max.z, shell.max.z, 0.002, 'rear including bumper');
  near(drawn.max.x, shell.max.x, 0.002, 'half width including bumper');
});

const vehicleMatrix = (fleet, id, material) => {
  const mesh = drawnOf(fleet, id).find(part => part.material.name === material);
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(0, matrix);
  return matrix;
};

test('the GLB tyres and lamps stay within the fixed paved bays', async () => {
  const { stage, render, fleet, world } = parking();
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  await stage.prefetch('tokyo', 'high');
  for (const [id, name, at, side] of [['tokyo-bus', 'bus_paint', 632, -1], ['tokyo-taxi', 'taxi_paint', 788, 1]]) {
    const { point: centre, right, forward } = trackFrame('tokyo', at, true);
    const cross = new THREE.Vector3().fromArray(right).multiplyScalar(side), ahead = new THREE.Vector3().fromArray(forward);
    render('tokyo', at);
    const meshes = drawnOf(fleet, id), parked = vehicleMatrix(fleet, id, name);
    assert.ok(meshes.length > 0 && meshes.length <= 15);
    for (const mesh of meshes) {
      assert.equal(mesh.count, 1);
      mesh.getMatrixAt(0, matrix);
      const { min, max } = geometryBox(mesh.geometry);
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        point.set(x, y, z).applyMatrix4(matrix).sub(centre);
        assert.ok(point.dot(cross) > 15 && point.dot(cross) < 48, id);
        assert.ok(Math.abs(point.dot(ahead)) < 7, id);
      }
    }
    render('tokyo', at + 15);
    assert.deepEqual(vehicleMatrix(fleet, id, name).toArray(), parked.toArray());
    world.position.x = 4;
    render('tokyo', at + 15);
    near(vehicleMatrix(fleet, id, name).elements[12], parked.elements[12] + 4, 1e-4, 'inherits parent offset');
    world.position.x = 0;
  }
  fleet.dispose();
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

/** Triangles each bus instance draws, keyed by its z, and the meshes each one used. */
function perBus(fleet) {
  const tris = new Map(), matrix = new THREE.Matrix4();
  for (const mesh of drawnOf(fleet, 'tokyo-bus')) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    const z = Math.round(matrix.elements[14]);
    tris.set(z, (tris.get(z) ?? 0) + triangles(mesh.geometry));
  }
  return tris;
}
/** Triangles of the meshes in `scene` (none of the hidden flight parts), split by whether `other` has a node of that name. */
async function lodTriangles(file, other) {
  const { scene } = await parseBus(file);
  const names = new Set(), split = { shared: 0, own: 0 };
  scene.traverse(object => names.add(object.name));
  const visit = (object, own) => {
    if (/^(lift_fan|thruster|nozzle_rear)/.test(object.name)) return;
    const mine = own || (other && !other.has(object.name));
    if (object.isMesh) split[mine ? 'own' : 'shared'] += triangles(object.geometry);
    for (const child of object.children) visit(child, mine);
  };
  if (other) visit(scene, false);
  return { names, split };
}

test('Medium and up draw the cabin (LOD0) within reach of the camera and LOD1 beyond it; Low never loads LOD0', async () => {
  const source = disk(), fleet = fleetOf(source, 2), eye = new THREE.Vector3(0, 3, 12);
  const far = new THREE.Matrix4().makeTranslation(0, 0, -200);
  const frame = quality => { fleet.begin(quality, eye); fleet.add('tokyo-bus', new THREE.Matrix4()); fleet.add('tokyo-bus', far); fleet.end(); };
  frame('medium');
  await fleet.settled();
  frame('medium');
  assert.deepEqual(source.calls.map(url => url.split('/').pop()).sort(), ['tokyo-bus-low.glb', 'tokyo-bus.glb']);
  const lowNames = (await lodTriangles('tokyo-bus-low.glb')).names, highNames = (await lodTriangles('tokyo-bus.glb')).names;
  const lod0 = (await lodTriangles('tokyo-bus.glb', lowNames)).split, lod1 = (await lodTriangles('tokyo-bus-low.glb', highNames)).split;
  const drawn = perBus(fleet);
  const mapped = drawnOf(fleet, 'tokyo-bus').filter(mesh => !!mesh.material.map);
  assert.deepEqual(mapped.map(mesh => mesh.material.name).sort(), ['bus_display', 'bus_display_low', 'bus_seat']);
  for (const mesh of mapped) assert.ok(mesh.geometry.hasAttribute('uv'), mesh.material.name);
  const looks = drawnOf(fleet, 'tokyo-bus');
  assert.equal(looks.filter(mesh => !isLightSource(mesh)).length, 21, 'shell, axle mounts and LOD-specific materials occupy 21 lit slots');
  assert.equal(looks.filter(isLightSource).length, 8, 'the two board variants and separate signals occupy eight lamp slots');
  const byMaterial = name => drawnOf(fleet, 'tokyo-bus').find(mesh => mesh.material.name === name);
  const position = mesh => {
    const matrix = new THREE.Matrix4();
    assert.equal(mesh.count, 1);
    mesh.getMatrixAt(0, matrix);
    return matrix.elements[14];
  };
  assert.equal(position(byMaterial('bus_glass')), 0);
  assert.equal(position(byMaterial('bus_seat')), 0);
  assert.equal(position(byMaterial('bus_display')), 0);
  assert.equal(position(byMaterial('bus_glass_dark')), -200);
  assert.equal(position(byMaterial('bus_display_low')), -200);
  assert.equal(drawn.get(0), lod0.shared + lod0.own, 'the near bus draws all of LOD0: shell and cabin');
  assert.equal(drawn.get(-200), lod0.shared + lod1.own, 'the far bus draws the LOD0 shell and the LOD1-only parts, never the cabin');
  fleet.begin('medium');
  fleet.add('tokyo-bus', new THREE.Matrix4());
  fleet.end();
  assert.equal(perBus(fleet).get(0), drawn.get(-200), 'without a camera every bus is far');

  const lowSource = disk(), lowFleet = fleetOf(lowSource, 2);
  lowFleet.begin('low', eye); lowFleet.add('tokyo-bus', new THREE.Matrix4()); lowFleet.end();
  await lowFleet.settled();
  lowFleet.begin('low', eye); lowFleet.add('tokyo-bus', new THREE.Matrix4()); lowFleet.add('tokyo-bus', far); lowFleet.end();
  assert.deepEqual(lowSource.calls, ['models/tokyo-bus/tokyo-bus-low.glb'], 'Low fetches only LOD1');
  const low = perBus(lowFleet);
  assert.equal(low.get(0), low.get(-200), 'Low draws LOD1 at every distance');
  fleet.dispose(); lowFleet.dispose();
});

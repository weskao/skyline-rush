import assert from 'node:assert/strict';
import test from 'node:test';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { readWave3DemoCheckpoint, encodeWave3DemoCheckpoint } from '../src/wave3-demo-storage.ts';

test('one real Demo Coin purchase unlocks the rim for any car, but equips are independent', () => {
  const now = () => 1_800_000_000_000;
  const demo = createWave3LocalDemo({ now });
  const rim = 'rim-fork-6';
  assert.equal(demo.redeemPreview(rim).status, 'insufficient-demo-coins');
  const start = demo.getCheckpoint();
  assert.ok(demo.restoreCheckpoint({ ...start, snapshot: {
    ...start.snapshot, demoEconomy: { coins: 700, diamonds: 20, firstFinishes: [] },
  } }));
  const cost = demo.redeemPreview(rim);
  assert.equal(cost.status, 'completed');
  assert.equal(cost.deltaDemoCoins, -260);
  assert.equal(cost.deltaDemoPoints, 0);
  assert.equal(cost.deltaDemoDiamonds, 0);
  assert.equal(demo.redeemPreview(rim).status, 'duplicate');
  assert.equal(demo.equipPreview(rim).status, 'invalid', 'rims do not replace the singleton VFX slot');
  assert.equal(demo.equipWheelRim('roadster', 'rim-slot-8').status, 'ineligible');
  assert.equal(demo.equipWheelRim('roadster', rim).status, 'completed');
  assert.equal(demo.equipWheelRim('riftfin-t2', rim).status, 'completed');
  assert.equal(demo.equipWheelRim('crimson-gt', rim).status, 'completed');
  assert.equal(demo.equipWheelRim('cyan-widebody-gt', rim).status, 'completed');
  assert.equal(demo.equipWheelRim('crimson-gt', 'factory').status, 'completed');
  const raw = encodeWave3DemoCheckpoint(demo.getCheckpoint(), now());
  const next = createWave3LocalDemo({ now });
  assert.ok(next.restoreCheckpoint(readWave3DemoCheckpoint(raw, 'guest', now()).checkpoint));
  assert.deepEqual(next.getSnapshot().equippedWheelRims, { roadster: rim, 'riftfin-t2': rim, 'cyan-widebody-gt': rim });
  assert.equal(next.getSnapshot().demoEconomy.coins, 440);
  assert.equal(next.setAccount('another-user').equippedWheelRims, undefined);
  assert.equal(demo.resetDemo().equippedWheelRims, undefined);
});

import { readFile } from 'node:fs/promises';
import { Group, Mesh, MeshStandardMaterial, Raycaster, Scene, Texture, Vector3 } from 'three';
import { CARS } from '../src/car-catalog.ts';
import { WHEEL_RIMS } from '../src/wheel-rim-catalog.ts';
import { createRimFitter } from '../src/wheel-rim-fit.ts';
import { readWheelGlb } from './helpers/wheel-rim-glb.js';
import { assertWheelTravel } from './helpers/wheel-rim-travel.js';

test('Traditional Chinese wheel shop explains shared ownership without a fixed car count', async () => {
  const panel = await readFile(new URL('../src/GarageWheelRims.vue', import.meta.url), 'utf8');
  assert.ok(panel.includes('使用試玩金幣購買一次，每台車可各自套用。'));
});

const corners = ['fl', 'fr', 'rl', 'rr'];
const read = path => readWheelGlb(new URL('../public/' + path, import.meta.url));

test('a new standard wheel set needs only measured fit data and rejects any broken corner atomically', () => {
  const scene = new Group(), template = new Mesh();
  const fit = { radius: .29, face: .11, depth: .22, replace: ['outer', 'insert'] };
  assert.ok(!Object.hasOwn(CARS, 'prototype'));
  const fitter = createRimFitter({ prototype: fit });
  const wheels = corners.map(corner => {
    const base = `wheel_${corner}`, side = corner.endsWith('l') ? -1 : 1;
    const wheel = new Group(), axle = new Group(), spin = new Group();
    wheel.name = base;
    wheel.position.set(side * 1.1, .48, corner.startsWith('f') ? -1.2 : 1.4);
    axle.position.set(side * .03, -.07, .05);
    spin.name = base + '_spin';
    scene.add(wheel.add(axle.add(spin)));
    const [tire, outer, insert] = ['tire', ...fit.replace].map(part => {
      const mesh = new Mesh();
      mesh.name = base + '_' + part;
      spin.add(mesh);
      return mesh;
    });
    return { side, spin, tire, outer, insert };
  });
  try {
    const undo = fitter.mount(scene, 'prototype', template);
    assert.ok(undo, 'unknown catalog ID with valid measurements should fit');
    for (const { side, spin, tire, outer, insert } of wheels) {
      const rim = spin.getObjectByName('custom_wheel_rim');
      assert.ok(tire.visible && !outer.visible && !insert.visible);
      const tip = rim.localToWorld(new Vector3(1, 0, 1)).sub(spin.getWorldPosition(new Vector3()));
      assert.ok(tip.distanceTo(new Vector3(side * (fit.face + fit.depth), 0, -fit.radius)) < 1e-6);
    }
    undo();
    for (const { insert, spin } of wheels) {
      for (const [part, field, bad] of [[insert, 'name', 'missing'], [spin, 'name', 'broken'],
        [spin.scale, 'x', -1], [spin.position, 'x', .1], [spin.rotation, 'y', Math.PI],
        [spin.parent.scale, 'z', -1], [spin.parent.rotation, 'z', Math.PI]]) {
        const old = part[field];
        part[field] = bad;
        assert.equal(fitter.mount(scene, 'prototype', template), null);
        assert.ok(wheels.every(w => w.tire.visible && w.outer.visible && w.insert.visible));
        assert.equal(scene.getObjectByName('custom_wheel_rim'), undefined);
        part[field] = old;
      }
    }
    for (const [key, value] of [['radius', 0], ['depth', NaN], ['face', Infinity], ['replace', []]]) {
      const previous = fit[key];
      fit[key] = value;
      assert.equal(fitter.mount(scene, 'prototype', template), null);
      fit[key] = previous;
    }
  } finally { fitter.dispose(); }
});

test('each shipped Three.js rim is a single draw, under the shared budget, with a matching 3× thumbnail', async () => {
  const finishes = new Set();
  for (const { file } of WHEEL_RIMS) {
    const { scene, parser } = await read(`models/wheel-rims/${file}.glb`);
    assert.equal(parser.json.meshes.length, 1);
    const [primitive] = parser.json.meshes[0].primitives;
    assert.equal(parser.json.meshes[0].primitives.length, 1);
    assert.ok(primitive.attributes.COLOR_0 >= 0);
    const rim = scene.getObjectByName('rim_finish');
    assert.ok(rim.geometry.index.count / 3 <= 4000);
    assert.ok(rim.material.emissive.getHex() === 0);
    assert.equal(rim.material.map, null);
    assert.ok(rim.material.roughness >= .27 && rim.material.roughness <= .56);
    assert.ok(rim.material.metalness >= .5 && rim.material.metalness <= .8);
    const finish = rim.material.roughness.toFixed(2) + ':' + rim.material.metalness.toFixed(2);
    assert.ok(!finishes.has(finish), file + ' has its own metal finish');
    finishes.add(finish);
    assert.equal(parser.json.extensionsUsed?.includes('KHR_materials_clearcoat') ?? false, false);
    assert.equal(parser.json.textures, undefined);
    const image = await readFile(new URL(`../public/feature-assets/wheel-rims/${file}.webp`, import.meta.url));
    assert.equal(image.subarray(8, 12).toString(), 'WEBP');
    assert.ok(image.length < 12_000);
  }
});

test('all five rims model a dished face and keep the center lock visible', async () => {
  const front = new Raycaster(new Vector3(0, 0, 2), new Vector3(0, 0, -1));
  for (const { file } of WHEEL_RIMS) {
    const { scene } = await read(`models/wheel-rims/${file}.glb`);
    const rim = scene.getObjectByName('rim_finish');
    const { position, normal } = rim.geometry.attributes;
    let slopedFace = 0;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), radius = Math.hypot(x, y);
      if (radius < .25 || radius > .88 || normal.getZ(i) < .89 || normal.getZ(i) > .995) continue;
      if (x * normal.getX(i) + y * normal.getY(i) < -.06 * radius) slopedFace++;
    }
    assert.ok(slopedFace >= 10, `${file} has only ${slopedFace} vertices across the recessed face`);
    const { face: { a, b, c } } = front.intersectObject(rim, false)[0];
    assert.ok([a, b, c].every(i => Math.hypot(position.getX(i), position.getY(i)) < .145),
      `${file} covers the center lock with its face`);
  }
});

function assertBrakeClearance(rim, caliper, label) {
  const profile = new Mesh(rim.geometry, rim.material);
  const front = new Raycaster(new Vector3(0, 0, 2), new Vector3(0, 0, -1));
  const points = caliper.geometry.attributes.position, point = new Vector3();
  for (let i = 0; i < points.count; i++) {
    rim.worldToLocal(caliper.localToWorld(point.fromBufferAttribute(points, i)));
    const radius = Math.hypot(point.x, point.y);
    for (let turn = 0; turn < 24; turn++) {
      const angle = turn * Math.PI / 12;
      front.ray.origin.set(radius * Math.cos(angle), radius * Math.sin(angle), 2);
      const [hit] = front.intersectObject(profile, false);
      if (hit?.face.normal.z > .5) assert.ok(point.z <= hit.point.z + .005, `${label} has a caliper through the rim face`);
    }
  }
}

for (const [car, { model }] of Object.entries(CARS)) {
  test(`${car}: all five GLBs fit four real spin pivots, high and low, and factory restores intact`, async () => {
    const { mount, dispose } = createRimFitter();
    try {
      for (const lod of ['', '-low']) {
        const { scene } = await read(`models/cars/${model}/${model}${lod}.glb`);
        const isCyan = car === 'cyan-widebody-gt';
        const isSolar = car === 'solar-vortex-gt';
        const factory = corners.map(c => scene.getObjectByName(isCyan ? `${c}_tire` : `wheel_${c}_${car === 'riftfin-t2' ? 'wheel' : 'tire'}`));
        const cyanRims = isCyan ? corners.flatMap(c => [scene.getObjectByName(`wheel_${c}_spin_cyan_gt_rim`), scene.getObjectByName(`${c}_rim_cyan`)]) : [];
        const factoryRims = factory.map(node => node.isGroup
          ? node.children.find(mesh => mesh.material.name === 'riftfin_rim') : undefined);
        const tyres = factory.map((node, i) => factoryRims[i]
          ? node.children.find(mesh => mesh.material.name === 'riftfin_tyre') : node);
        const positions = tyres.map(t => t.geometry.attributes.position.array.slice());
        const original = tyres.map(t => t.geometry);
        for (const { file } of WHEEL_RIMS) {
          const { scene: asset } = await read(`models/wheel-rims/${file}.glb`);
          const template = asset.getObjectByName('rim_finish');
          const undo = mount(scene, car, template);
          assert.ok(undo, 'all four attachments matched contract');
          try {
            const all = corners.map(c => scene.getObjectByName(`wheel_${c}_spin`).getObjectByName('custom_wheel_rim'));
            for (const [i, rim] of all.entries()) {
              assert.equal(rim.geometry, template.geometry);
              assert.equal(rim.material, template.material);
              assert.equal(rim.parent.name, `wheel_${corners[i]}_spin`);
              assert.equal(tyres[i].visible, true);
              assert.deepEqual(tyres[i].geometry.attributes.position.array, positions[i]);
              if (factoryRims[i]) {
                assert.equal(factoryRims[i].visible, false);
                assert.equal(tyres[i].geometry, original[i]);
              } else if (car === 'riftfin-t2') assert.ok(tyres[i].geometry.index.count < original[i].index.count);
              if (isCyan) {
                assert.ok(cyanRims.every(piece => !piece.visible));
                assert.equal(tyres[i].geometry, original[i]);
                assert.equal(scene.getObjectByName(`${corners[i]}_caliper`).visible, true);
                assert.equal(scene.getObjectByName(`${corners[i]}_disc`).visible, true);
              }
              if (isCyan || isSolar) {
                // New face stays within the authored lip and inside the wheel envelope on both sides.
                rim.updateMatrix();
                const pos = rim.geometry.getAttribute('position'), point = new Vector3();
                let x = -Infinity, radial = 0;
                for (let j = 0; j < pos.count; j++) {
                  point.fromBufferAttribute(pos, j).applyMatrix4(rim.matrix);
                  x = Math.max(x, Math.abs(point.x));
                  const r = Math.hypot(point.y, point.z);
                  radial = Math.max(radial, r);
                  if (isSolar && r < .27) assert.ok(Math.abs(point.x) > .09, 'spokes clear the fixed caliper');
                }
                assert.ok(isSolar ? x > .137 && x < .145 : x > .15 && x <= .171, `flush wheel face: ${x}`);
                assert.ok(radial > .31 && radial <= .323, `fits the authored outer lip: ${radial}`);
              }
              if (isSolar) {
                const base = `wheel_${corners[i]}`;
                assert.equal(tyres[i].geometry, original[i]);
                assert.equal(scene.getObjectByName(base + '_rim').visible, false);
                assert.equal(scene.getObjectByName(base + '_caliper').visible, true);
                assert.equal(scene.getObjectByName(base + '_disc').visible, true);
                assert.equal(scene.getObjectByName(base + '_caliper').parent.name, base + '_axle');
                assert.equal(scene.getObjectByName(base + '_disc').parent.name, base + '_spin');
              }
              if (car === 'crimson-gt') {
                assert.equal(scene.getObjectByName(`wheel_${corners[i]}_caliper`).visible, true);
                assert.equal(scene.getObjectByName(`wheel_${corners[i]}_disc`).visible, true);
              }
            }
            scene.updateMatrixWorld(true);
            const right = all[1], left = all[0];
            const caliper = scene.getObjectByName(isCyan ? 'fl_caliper' : 'wheel_fl_caliper');
            if (caliper) assertBrakeClearance(left, caliper, `${car}${lod} ${file}`);
            const p = new Vector3(.31, .2, .07);
            const rightDelta = right.localToWorld(p.clone()).sub(right.parent.getWorldPosition(new Vector3()));
            const leftDelta = left.localToWorld(p.clone()).sub(left.parent.getWorldPosition(new Vector3()));
            assert.ok(rightDelta.distanceTo(new Vector3(-leftDelta.x, leftDelta.y, leftDelta.z)) < 1e-5);
            assertWheelTravel(scene, corners, all, tyres, `${car}${lod} ${file}`);
          } finally { undo(); }
          assert.deepEqual(tyres.map(t => t.geometry), original);
          assert.ok(factoryRims.every(rim => !rim || rim.visible));
          assert.ok(cyanRims.every(rim => rim.visible));
          if (isSolar) assert.ok(corners.every(c => scene.getObjectByName(`wheel_${c}_rim`).visible));
          assert.equal(scene.getObjectByName('custom_wheel_rim'), undefined);
        }
      }
    } finally { dispose(); }
  });
}

test('Riftfin split primitives replace only four factory rims, preserving tyres and original visibility', async () => {
  const { scene } = await read('models/cars/riftfin-t2/riftfin-t2.glb');
  const { scene: asset } = await read('models/wheel-rims/arc-3.glb');
  const template = asset.getObjectByName('rim_finish');
  const pairs = corners.map(corner => {
    const stem = `wheel_${corner}`;
    const previous = scene.getObjectByName(`${stem}_wheel`);
    const geometry = previous.isMesh ? previous.geometry : previous.children[0].geometry;
    const group = new Group();
    group.name = previous.name;
    const tyre = new Mesh(geometry, new MeshStandardMaterial({ name: 'riftfin_tyre' }));
    const rim = new Mesh(geometry, new MeshStandardMaterial({ name: 'riftfin_rim' }));
    previous.parent.add(group.add(tyre, rim));
    previous.removeFromParent();
    return { tyre, rim };
  });
  pairs[0].rim.visible = false;
  const fitter = createRimFitter();
  try {
    const undo = fitter.mount(scene, 'riftfin-t2', template);
    assert.ok(undo);
    assert.ok(pairs.every(({ tyre, rim }) => tyre.visible && !rim.visible));
    assert.equal(corners.filter(c => scene.getObjectByName(`wheel_${c}_spin`)
      .getObjectByName('custom_wheel_rim')?.geometry === template.geometry).length, 4);
    undo();
    assert.deepEqual(pairs.map(({ rim }) => rim.visible), [false, true, true, true]);
    assert.ok(pairs.every(({ tyre }) => tyre.visible));
    pairs[3].rim.material.name = 'unknown';
    assert.equal(fitter.mount(scene, 'riftfin-t2', template), null, 'reject an unrecognized fourth wheel before mutating any wheel');
    assert.deepEqual(pairs.map(({ rim }) => rim.visible), [false, true, true, true]);
    assert.equal(scene.getObjectByName('custom_wheel_rim'), undefined);
  } finally { fitter.dispose(); }
});

test('temporary film rims use the four real pivots and never remove a saved rim or the factory tyre', async () => {
  const { mount, prepare, dispose } = createRimFitter();
  const car = 'riftfin-t2', model = CARS[car].model;
  const { scene } = await read(`models/cars/${model}/${model}-low.glb`);
  const equipped = (await read('models/wheel-rims/bridge-5.glb')).scene.getObjectByName('rim_finish');
  const film = (await read('models/wheel-rims/fork-6.glb')).scene.getObjectByName('rim_finish');
  const undo = mount(scene, car, equipped);
  const spins = corners.map(c => scene.getObjectByName(`wheel_${c}_spin`));
  const assets = spins.map(spin => spin.getObjectByName('custom_wheel_rim'));
  const before = spins.map(spin => [...spin.children]);
  const show = prepare(scene, car, film, 'opening_wheel_rim');
  assert.deepEqual(spins.map(spin => [...spin.children]), before, 'preparing a shot does not alter the live rig');
  try {
    show.show();
    try {
      for (const [i, spin] of spins.entries()) {
        assert.equal(spin.getObjectByName('opening_wheel_rim')?.geometry, film.geometry);
        assert.equal(assets[i].visible, false);
      }
    } finally { show.hide(); }
    assert.deepEqual(spins.map(spin => [...spin.children]), before);
    assert.ok(assets.every(rim => rim.visible && rim.geometry === equipped.geometry));
  } finally { undo(); dispose(); }
});

test('a rim reflects the car map more strongly than the body and leaves the body material alone', async t => {
  const { createWheelRimRenderer, RIM_REFLECTION } = await import('../src/wheel-rim-renderer.ts');
  const { CAR_REFLECTION } = await import('../src/car-reflections.ts');
  t.mock.method(globalThis, 'fetch', async url =>
    new Response(await readFile(new URL('../public' + url, import.meta.url))));
  const envMap = new Texture();
  const body = new MeshStandardMaterial({ envMap, envMapIntensity: CAR_REFLECTION.intensity });
  const car = new Group();
  car.userData.body = new Mesh(undefined, body);
  let warmed;
  const compiled = new Promise(resolve => { warmed = resolve; });
  const rims = createWheelRimRenderer('/', async group => warmed(group.children[0].material), {});
  rims.prepareOpening({ name: 'home', car, scene: new Scene() });
  const rim = await compiled;
  assert.equal(rim.envMap, envMap, 'the same softened map, so no new shader or texture');
  assert.equal(rim.envMapIntensity, CAR_REFLECTION.intensity * RIM_REFLECTION);
  assert.ok(RIM_REFLECTION > 1.5, 'the paint intensity alone leaves metal rims near black');
  assert.equal(body.envMapIntensity, CAR_REFLECTION.intensity);
});

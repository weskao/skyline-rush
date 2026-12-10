// Per-car rear-port count: a GLB with two `nozzle_rear_NN` nodes shows exactly two jets, on its own nozzles, in every
// rear-port VFX module; the contract four (Roadster, Crimson GT) and the procedural car stay exactly as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { REAR_PORTS, createAeroVFX } from '../src/aero-vfx.js';
import { rearPortsOf } from '../src/rear-ports.ts';
import { CAR_STYLES, makeCar } from '../src/car-model.js';
import { createRace } from '../src/game.js';
import { MAX_SPEED } from '../src/drive-rules.ts';
import { vfxSettings } from '../src/vfx-settings.ts';
import { createNitroSparks, createSparkBatch, nitroSparks } from '../src/nitro-sparks.ts';
import { createGarageModel } from '../src/garage-model.ts';

const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0)); };
const CONTRACT_X = [-0.62, -0.22, 0.22, 0.62];
const TWO = [[-0.3, 0.52, 2.2], [0.3, 0.52, 2.2]]; // a keel between two nozzles, same height and diameter
const SCALE = [1.1, 0.95, 0.95]; // car-display-size.ts: x to the width, y and z one factor

/** A stand-in GLB: a body and one `nozzle_rear_NN` group per pivot, under an offset parent as exported. */
function glb(pivots, scale = [1, 1, 1]) {
  const root = new THREE.Group(), parent = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, 4.4));
  body.name = 'body'; root.add(body);
  parent.position.z = -0.4; root.add(parent);
  pivots.forEach(([x, y, z], i) => {
    const nozzle = new THREE.Group();
    nozzle.name = `nozzle_rear_0${i + 1}`;
    nozzle.position.set(x, y, z + 0.4);
    parent.add(nozzle);
  });
  root.scale.fromArray(scale);
  return root;
}

const m = new THREE.Matrix4(), v = new THREE.Vector3();
/** Every per-port drawable after a held NITRO with the Void thruster and a trail skin: positions in car space. */
function perPort(aero, car) {
  const race = createRace(), options = vfxSettings({ quality: 'high' });
  race.phase = 'racing'; Object.assign(race.player, { nitroTime: 30, speed: MAX_SPEED });
  aero.setSkins({ thruster: 'thruster-void', 'nitro-trail': 'nitro-trail-cyan' });
  for (let i = 0; i < 20; i++) aero.update(race, 0.05, new THREE.Vector3(), options, false);
  const rear = aero.group.getObjectByName('Rear ports'), carSpace = local => local.clone().add(rear.position).toArray();
  const drawn = prefix => rear.children.filter(c => c.name.startsWith(prefix) && c.visible).map(c => carSpace(c.position));
  const instances = name => {
    const mesh = rear.getObjectByName(name);
    assert.ok(mesh.visible, `${name} shows`);
    return Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return carSpace(v.setFromMatrixPosition(m)); });
  };
  const live = [], { position, alpha } = aero.worldEffects.children.find(c => c.isPoints).geometry.attributes;
  for (let i = 0; i < alpha.count; i++) if (alpha.array[i] > 0) live.push(position.array[i * 3]);
  car.updateMatrixWorld(true);
  return { jets: drawn('Cold gas nozzle'), discs: drawn('Thruster glow'), flare: instances('Sprint nozzle flare'),
    streaks: instances('NITRO trail streaks'), halo: instances('NITRO trail halo'), beams: instances('Void pulse beams'),
    wakeX: live, ports: rear.userData.ports };
}

function dressedAero(pivots, scale) {
  const car = makeCar(CAR_STYLES.roadster), scene = new THREE.Scene();
  scene.add(car);
  const aero = createAeroVFX(scene, car);
  if (!pivots) return { car, aero, scene };
  const source = glb(pivots, scale);
  const cache = { async load(id) { return { kind: 'model', id, instance: () => source.clone(true), release() {} }; } };
  const model = createGarageModel({ id: 'roadster2', cache, dataset: {}, compile: async () => {} });
  const host = { name: 'home', car, keep: aero.group, scene, fitAirflow: aero.fitAirflow };
  return { car, aero, scene, model, host };
}

const near = (actual, expected, label) => {
  assert.equal(actual.length, expected.length, `${label}: ${actual.length} ports`);
  // 1e-6: instance matrices are float32
  actual.forEach((p, i) => p.forEach((c, axis) => assert.ok(Math.abs(c - expected[i][axis]) < 1e-6, `${label} ${i}: ${p} vs ${expected[i]}`)));
};

test('rearPortsOf: no model, no nozzles or the contract four keep REAR_PORTS itself', () => {
  assert.equal(rearPortsOf(), REAR_PORTS);
  assert.equal(rearPortsOf(glb([])), REAR_PORTS);
  assert.equal(rearPortsOf(glb(CONTRACT_X.map(x => [x, 0.64, 2.39]))), REAR_PORTS, 'roadster2');
  assert.equal(rearPortsOf(glb(CONTRACT_X.map(x => [x, 0.31, 1.975]), SCALE)), REAR_PORTS, 'Crimson GT: contract spacing, scaled');
});

test('rearPortsOf: two nozzles give two ports, placed relative to nozzle_rear_01 (the Rear ports anchor) at the display scale', () => {
  const ports = rearPortsOf(glb(TWO, SCALE)), [x0, y0, z0] = REAR_PORTS[0].position;
  assert.equal(ports.length, 2);
  near(ports.map(p => p.position), [[x0, y0, z0], [x0 + 0.6 * SCALE[0], y0, z0]], 'ports');
  for (const port of ports) { assert.deepEqual(port.direction, [0, 0, 1]); assert.equal(port.size, REAR_PORTS[0].size); }
});

test('a GLB with two rear nozzles shows exactly two ports in every rear-port VFX module, on its nozzles', async () => {
  const { car, aero, model, host } = dressedAero(TWO, SCALE);
  model.sync(true, 'high', host);
  await settle();
  const scale = car.userData.displayScale.toArray(); // fitToRoadsterSize (car-display-size.ts) refits the stand-in's scale
  const shown = perPort(aero, car), expected = TWO.map(p => p.map((c, axis) => c * scale[axis]));
  assert.equal(shown.ports.length, 2, 'Rear ports userData.ports (nitro-sparks.ts reads it)');
  near(shown.jets, expected, 'sprint-plume jets');
  near(shown.flare, expected, 'sprint-plume flare');
  near(shown.streaks, expected, 'NITRO trail streaks');
  near(shown.halo, expected, 'NITRO trail halo');
  assert.equal(shown.beams.length, 2, 'Void pulse beams');
  near(shown.discs.map(([x, y]) => [x, y]), expected.map(([x, y]) => [x, y]), 'thruster glow discs');
  const four = dressedAero(), fourWake = perPort(four.aero, four.car).wakeX.length; // the same frames on the four-port car
  assert.ok(fourWake > 0);
  assert.equal(shown.wakeX.length * 2, fourWake, 'the wake emits one particle per port');
});

test('undressing the two-nozzle GLB restores the four contract ports exactly', async () => {
  const fresh = dressedAero(), before = perPort(fresh.aero, fresh.car);
  const { car, aero, model, host } = dressedAero(TWO, SCALE);
  model.sync(true, 'high', host);
  await settle();
  model.sync(false, 'high', null);
  assert.deepEqual(perPort(aero, car), before);
});

test('the contract four (Roadster, Crimson GT) and the procedural car draw exactly today\'s four ports', async () => {
  const fresh = dressedAero(), procedural = perPort(fresh.aero, fresh.car);
  assert.equal(procedural.ports, REAR_PORTS);
  assert.deepEqual(procedural.jets.map(([x]) => x), CONTRACT_X);
  for (const key of ['flare', 'streaks', 'halo']) near(procedural[key], REAR_PORTS.map(p => p.position), key);
  assert.equal(procedural.beams.length, 4);
  assert.deepEqual(procedural.discs, CONTRACT_X.map(x => [x, 0.64, 2.45]));
  for (const [name, pivots, scale] of [['roadster2', CONTRACT_X.map(x => [x, 0.64, 2.39])], ['Crimson GT', CONTRACT_X.map(x => [x, 0.31, 1.975]), SCALE]]) {
    const { car, aero, model, host } = dressedAero(pivots, scale);
    model.sync(true, 'high', host);
    await settle();
    const shown = perPort(aero, car), offset = aero.group.getObjectByName('Rear ports').position.toArray();
    const moved = list => list.map(p => p.map((c, axis) => c - offset[axis])); // as the procedural ports, before the rigid move
    assert.equal(shown.ports, REAR_PORTS, name);
    for (const key of ['jets', 'discs', 'flare', 'streaks', 'halo', 'beams']) near(moved(shown[key]), procedural[key], `${name} ${key}`);
  }
});

test('NITRO sparks alternate over the car\'s own ports and start at them', () => {
  const two = rearPortsOf(glb(TWO, SCALE)), batch = createSparkBatch();
  const seen = new Set();
  for (let i = 0; i < 40; i++) for (const spark of nitroSparks(batch, 1, 'high', 1 / 30, false, 1, Math.random, two).sparks.slice(0, batch.count)) {
    seen.add(spark.port);
    assert.equal(Math.sign(spark.side), Math.sign(two[spark.port].position[0]), 'fans outward');
  }
  assert.deepEqual([...seen].sort(), [0, 1]);
  const pose = new THREE.Group(), rear = new THREE.Group();
  rear.name = 'Rear ports'; rear.userData.ports = two; pose.add(rear);
  const starts = [];
  const sparks = createNitroSparks((x, y, _distance, vx, vy) => starts.push([x + vx / 30, y + vy / 30]));
  for (let i = 0; i < 10; i++) sparks.update(pose, { nitroTime: 1, speed: 0 }, 0, 0, 0, 1 / 30, 'high', false);
  assert.ok(starts.length > 0);
  for (const [x, y] of starts) assert.ok(two.some(p => Math.abs(p.position[0] - x) < 1e-9 && Math.abs(p.position[1] - y) < 1e-9), `${x},${y}`);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { addRoadsterDiffuserGate, createRoadsterRearEffects } from '../src/roadster-diffuser-gate.js';
import { createRoadsterLowerJetVfx } from '../src/roadster-lower-jet-vfx.ts';
import profile from '../assets-src/cars/roadster2/lower-outlet-photo-profile.json' with { type: 'json' };
import { hasExplicitGaragePreviewTier, setGaragePreviewTier } from '../src/garage-preview-tier.ts';

function setup() {
  const parent = new THREE.Group();
  return { parent, jets: createRoadsterLowerJetVfx(parent) };
}

test('four Roadster exhausts are one attached depth-tested draw, no draw while parked', () => {
  const { parent, jets } = setup();
  assert.deepEqual(parent.children, [jets.mesh]);
  assert.equal(jets.mesh.isInstancedMesh, true);
  assert.equal(jets.mesh.count, 4);
  assert.equal(jets.mesh.material.depthTest, true);
  assert.equal(jets.mesh.material.depthWrite, false);
  assert.equal(jets.mesh.visible, false);
  for (let i = 0; i < 80; i++) jets.update(1 / 60, true, false, false);
  assert.equal(jets.mesh.visible, false, 'elapsed time alone cannot make the outlets fire');
});

test('small separate jets smoothly ignite, hold, change tint for nitro, and fade', () => {
  const { jets } = setup();
  jets.update(1 / 60, true, true, false);
  assert.ok(jets.mesh.visible);
  const u = jets.mesh.material.uniforms, first = u.power.value;
  for (let i = 0; i < 20; i++) jets.update(1 / 60, true, true, false);
  assert.ok(u.power.value > first && u.power.value < 1);
  const hold = u.power.value, blue = u.nitro.value;
  for (let i = 0; i < 20; i++) jets.update(1 / 60, true, false, true);
  assert.ok(u.nitro.value > blue);
  assert.ok(u.power.value > hold);
  const lit = u.power.value;
  jets.update(1 / 60, true, false, false);
  assert.ok(u.power.value < lit && u.power.value > 0 && jets.mesh.visible);
  for (let i = 0; i < 80; i++) jets.update(1 / 60, true, false, false);
  assert.equal(jets.mesh.visible, false);
});

test('model fit binds the instance-scaled Roadster throat centers, separate from the upper plume', () => {
  const { jets } = setup();
  const profile = JSON.parse(readFileSync(new URL('../assets-src/cars/roadster2/lower-outlet-photo-profile.json', import.meta.url)));
  const port = new THREE.Matrix4(), center = new THREE.Vector3(), dir = new THREE.Vector3();
  const assertLocations = (centers, scale) => {
    for (const [i, position] of centers.entries()) {
      jets.mesh.getMatrixAt(i, port);
      const actual = center.setFromMatrixPosition(port);
      const expected = new THREE.Vector3(...position).multiply(scale);
      assert.ok(actual.distanceTo(expected) < .011);
      dir.set(0, 0, 1).transformDirection(port);
      assert.ok(dir.dot(new THREE.Vector3(...profile.direction)) > .999);
    }
  };
  assertLocations(profile.procedural.centers, new THREE.Vector3(1, 1, 1));
  const model = new THREE.Group(); model.userData.garageModel = 'roadster2'; model.scale.set(1.1, .9, .88);
  jets.fit(model);
  assertLocations(profile.authored.centers, model.scale);
  const version = jets.mesh.instanceMatrix.version;
  jets.update(1 / 60, true, true, true);
  assert.equal(jets.mesh.instanceMatrix.version, version, 'updates change uniforms only, never geometry or instance buffers');
});

test('off/Low/comfort disable emission immediately, and a dressed GT never takes the lower layer', () => {
  const { jets } = setup();
  jets.update(.05, true, true, false);
  jets.update(.05, false, true, true);
  assert.equal(jets.mesh.visible, false);
  assert.equal(jets.mesh.material.uniforms.power.value, 0);
  const gt = new THREE.Group(); gt.userData.garageModel = 'crimson-gt';
  jets.fit(gt);
  jets.update(.05, true, true, true);
  assert.equal(jets.mesh.visible, false);
  jets.fit();
  jets.update(.05, true, true, false);
  assert.equal(jets.mesh.visible, true, 'undressing restores procedural Roadster');
});

test('only an explicit tier choice enables the Studio extension (default upper demo is unchanged)', () => {
  assert.equal(hasExplicitGaragePreviewTier(), false);
  setGaragePreviewTier('boost');
  assert.equal(hasExplicitGaragePreviewTier(), true);
  const stage = readFileSync(new URL('../src/garage-stage.ts', import.meta.url), 'utf8');
  assert.match(stage, /!showroom && hasExplicitGaragePreviewTier\(\)/);
  const aero = readFileSync(new URL('../src/aero-vfx.js', import.meta.url), 'utf8');
  assert.match(aero, /enabled && !calm && settings\.quality !== 'low'/);
  assert.match(aero, /car\.boosting, car\.nitroTime > 0/);
});

const { recess, procedural: { slide } } = profile.gate;
function rearGate() {
  const vehicle = new THREE.Group(), local = new THREE.Group();
  addRoadsterDiffuserGate(vehicle);
  const [left, right] = ['diffuser_gate_l', 'diffuser_gate_r'].map(name => vehicle.getObjectByName(name));
  const rest = right.position.clone(), restLeft = left.position.x;
  assert.equal(restLeft, -rest.x, 'the pairs rest mirrored about the centreline');
  // [sideways travel of the right pair, how far both pairs sit behind the frame]
  const pose = () => {
    assert.ok(Math.abs(left.position.x - restLeft + right.position.x - rest.x) < 1e-12, 'the pairs mirror each other');
    assert.equal(left.position.z, right.position.z);
    assert.equal(right.position.y, rest.y);
    assert.equal(vehicle.getObjectByName('diffuser_gate').rotation.x, 0, 'nothing hinges');
    return [right.position.x - rest.x, rest.z - right.position.z];
  };
  return { local, pose, rear: createRoadsterRearEffects(vehicle, local) };
}
const near = (value, target) => Math.abs(value - target) < 1e-9;

test('the rear gate leaves drop in, then slide apart with elapsed time at speed, with hysteresis and no passive jet draw', () => {
  for (const fps of [30, 60, 120]) {
    const { local, pose, rear } = rearGate();
    const step = (frames, speed) => {
      for (let i = 0; i < frames; i++) rear.update(1 / fps, true, true, speed, false, false, false);
    };
    step(fps, 54);
    assert.deepEqual(pose(), [0, 0], 'below 200 km/h from closed');
    step(fps / 15, 56);
    let [out, back] = pose();
    assert.ok(out === 0 && back > 0 && back < recess, 'the leaves unlatch inward before they move sideways');
    step(fps / 6 - fps / 15, 56);
    [out, back] = pose();
    assert.ok(near(back, recess) && out > slide * .04 && out < slide * .12, 'same partial pose at equal elapsed time');
    step(fps, 52);
    rear.update(0, false, false, 52, false, false, false);
    step(fps, 52);
    [out, back] = pose();
    assert.ok(near(out, slide) && near(back, recess), 'remains open in the 180–200 km/h band');
    assert.equal(local.children[0].visible, false, 'speed alone does not fire the jets');
    step(fps, 49);
    assert.deepEqual(pose(), [0, 0]);
  }
});

test('the lower jets wait for the gate and finish fading before it closes', () => {
  const { local, pose, rear } = rearGate();
  const jet = local.children[0];
  const frame = (boost, calm = false) => rear.update(1 / 60, !calm, true, 0, calm, boost, false);
  frame(true);
  assert.ok(pose()[1] > 0 && !jet.visible);
  for (let i = 0; i < 12; i++) frame(true);
  assert.ok(pose()[0] > 0 && pose()[0] < slide * .5 && !jet.visible, 'no jet through a half-open shutter');
  for (let i = 0; i < 30; i++) frame(true);
  assert.ok(near(pose()[0], slide));
  assert.ok(jet.visible);
  frame(false);
  assert.ok(near(pose()[0], slide));
  assert.ok(jet.visible);
  for (let i = 0; i < 100; i++) frame(false);
  assert.ok(!jet.visible);
  assert.deepEqual(pose(), [0, 0]);
  frame(true, true);
  assert.ok(near(pose()[0], slide) && near(pose()[1], recess), 'reduced motion jumps to the final state');
  assert.equal(jet.visible, false);
  const gt = new THREE.Group(); gt.userData.garageModel = 'crimson-gt';
  rear.fit(gt);
  for (let i = 0; i < 30; i++) frame(true);
  assert.ok(!jet.visible, 'no Roadster jets on GT');
  assert.deepEqual(pose(), [0, 0], 'the unused fallback gate is left closed');
});

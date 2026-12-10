import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createRoadsterLowerJetVfx } from '../src/roadster-lower-jet-vfx.ts';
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
  assert.match(aero, /car\.boosting, nitroActive/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { createCircuitScene } from '../src/circuit-scene.ts';
import { harborBoatPath } from '../src/harbor-workboat.ts';

const boatName = 'Harbor seaward utility workboat';
test('Harbor boat lazily reuses one texture-free geometry and freezes with motion preference', () => {
  const scene = new Scene(), circuit = createCircuitScene(scene);
  circuit.update(1438, 'low', 15);
  const find = () => scene.getObjectByName(boatName);
  assert.equal(find(), undefined);
  circuit.update(1438, 'medium', 28);
  const boat = find();
  assert.equal(boat.geometry.index.count, 254 * 3);
  assert.equal(boat.material.map, null);
  assert.equal(boat.frustumCulled, true);
  const moved = boat.position.clone();
  circuit.update(1438, 'high', 32);
  assert.strictEqual(find(), boat);
  assert.ok(moved.distanceTo(boat.position) > 6);
  const hold = boat.position.clone(), yaw = boat.rotation.y;
  circuit.update(1438, 'high', 33, true);
  circuit.update(1438, 'high', 40, true);
  assert.ok(boat.position.equals(hold));
  assert.equal(boat.rotation.y, yaw);
  circuit.update(1438, 'high', 41, false);
  assert.ok(boat.position.equals(hold));
  circuit.update(1438, 'high', 42, false);
  assert.ok(boat.position.distanceTo(hold) > 1.5);
  circuit.update(1438, 'low', 42);
  assert.equal(boat.visible, false);
  let frees = 0;
  boat.geometry.addEventListener('dispose', () => frees++);
  circuit.dispose(); circuit.dispose(); assert.equal(frees, 1);
});

test('Harbor boat stays on a continuous closed route seaward of the berth', () => {
  const path = harborBoatPath();
  const sample = t => path.write(t, { x: 0, z: 0, yaw: 0, s: 0, outward: 0 });
  const a = sample(path.period - .025), b = sample(path.period + .025);
  const distance = new Vector3(a.x, 0, a.z).distanceTo(new Vector3(b.x, 0, b.z));
  assert.ok(distance > .06 && distance < .13);
  assert.ok(Math.cos(a.yaw - b.yaw) > .999);
  for(let i=0;i<96;i++) {
    const p=sample(path.period*i/96);
    assert.ok(p.s>=1478 && p.s<=1572 && p.outward>=58.5 && p.outward<=79.5);
  }
});

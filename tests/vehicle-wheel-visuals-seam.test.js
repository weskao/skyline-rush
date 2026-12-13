import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D } from 'three';
import { updateVehicleWheels } from '../src/vehicle-wheel-visuals.ts';

test('a world cut can settle the landing stance while ordinary motion still damps it', () => {
  const car = new Object3D();
  car.userData.wheels = [-1, 1].map(x => {
    const wheel = new Object3D();
    wheel.position.set(x, 0, -1);
    wheel.rotation.z = x;
    for (let n = 0; n < 3; n++) wheel.add(new Object3D());
    return wheel;
  });
  const [left, right] = car.userData.wheels;
  const grounded = { altitude: 0, speed: 40, steering: .5 };
  updateVehicleWheels(car, grounded, false, 1 / 60);
  assert.ok(left.rotation.z < -.5 && right.rotation.z > .5, 'live wheel animation still damps');
  updateVehicleWheels(car, { ...grounded, settleWheelTilt: true }, false, 1 / 60);
  assert.ok(car.userData.wheels.every(wheel => wheel.rotation.z === 0), 'the next shot begins with the exact ground stance');
  updateVehicleWheels(car, { ...grounded, altitude: 1.6, settleWheelTilt: true }, false, 1 / 60);
  assert.equal(left.rotation.z, -Math.PI / 2.6);
  assert.equal(right.rotation.z, Math.PI / 2.6);
  assert.equal(right.rotation.y, -.15);
  assert.ok(right.children[2].rotation.x < 0, 'steering and tyre roll remain live');
});

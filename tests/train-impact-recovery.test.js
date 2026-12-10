import test from 'node:test';
import assert from 'node:assert/strict';
import { startRoadRecovery, advanceRoadRecovery, roadRecoveryFade, roadFallPose, roadFallInProgress } from '../src/road-falls.ts';

const fresh = () => ({ distance: 5000, x: -3, altitude: 8, verticalSpeed: 0, speed: 60, cooldown: 1.5, combo: 0, drift: null, trick: null, poweredFlightTime: 0, flightBoosted: false, falls: 0, fall: null });
test('train impact shows an impulse-driven tumble before the ordinary R reseat, at 30/60/120 Hz', () => {
  for (const hz of [30, 60, 120]) {
    const car = fresh(), seat = { distance: 4972 };
    startRoadRecovery(car, seat, car.distance, 1, .4, 'reset', false, { forward: -18, lateral: 11, lift: 4 });
    assert.ok(car.recovery.transferAt >= 1, 'collision is visible before reset');
    assert.equal(car.speed, 0);
    assert.equal(car.falls, 0);
    for (let i = 0; i < hz / 2; i++) assert.equal(advanceRoadRecovery(car, 1 / hz), undefined);
    assert.equal(car.distance, 5000, 'no scored travel during cinematic');
    assert.ok(roadFallInProgress(car.recovery));
    const pose = roadFallPose(car.recovery);
    assert.ok(pose.forward < -2 && pose.lateral > 2 && Math.abs(pose.yaw) > .2 && Math.abs(pose.roll) > .2);
    assert.ok(roadRecoveryFade(car.recovery) < .01);
    let transfers = 0;
    while (car.recovery) {
      if (advanceRoadRecovery(car, 1 / hz)) transfers++;
    }
    assert.equal(transfers, 1);
    assert.equal(car.distance, 4972);
    assert.equal(car.altitude, 0);
    assert.equal(car.x, 0);
    assert.equal(car.falls, 0);
  }
});
test('mirrored train impulses mirror lateral motion and tumble, with gravity and damping', () => {
  const a = fresh(), b = fresh();
  for (const [car, sign] of [[a, 1], [b, -1]]) {
    startRoadRecovery(car, { distance: 4972 }, 5000, 1, .4, 'reset', false, { forward: 4, lateral: sign * 15, lift: 4 });
    advanceRoadRecovery(car, .2);
    assert.ok(car.altitude > 8);
    assert.ok(car.verticalSpeed < 4);
  }
  const pa = roadFallPose(a.recovery), pb = roadFallPose(b.recovery);
  assert.equal(pa.lateral, -pb.lateral);
  assert.equal(pa.roll, -pb.roll);
  assert.equal(pa.yaw, -pb.yaw);
  const first = pa.lateral;
  advanceRoadRecovery(a, .2);
  assert.ok(roadFallPose(a.recovery).lateral - first < first, 'sliding decelerates');
});
test('train impulse uses relative signed speed and crossing direction', async () => {
  const { trainImpactImpulse } = await import('../src/road-falls.ts');
  const rear = trainImpactImpulse(60, 20, 0, 1);
  const head = trainImpactImpulse(60, -20, 0, 1);
  assert.ok(head.forward < rear.forward && head.lift >= rear.lift);
  assert.ok(trainImpactImpulse(0, 20, 0, 1).forward > 0);
  assert.ok(trainImpactImpulse(5, 0, -20, 1).lateral < 0);
  assert.ok(trainImpactImpulse(5, 0, 20, -1).lateral > 0);
});
test('the real Three.js mesh translates and tumbles; reduced motion keeps the normal pose', async () => {
  const { Object3D, Vector3 } = await import('three');
  const { poseRoadRecovery, frameRoadRecovery } = await import('../src/road-recovery-view.ts');
  const car = fresh();
  startRoadRecovery(car, { distance: 4972 }, 5000, 1, .4, 'reset', false, { forward: -18, lateral: 11, lift: 4 });
  advanceRoadRecovery(car, .5);
  const mesh = new Object3D(), calm = new Object3D();
  poseRoadRecovery(mesh, car.recovery, car.altitude, undefined, false);
  poseRoadRecovery(calm, car.recovery, car.altitude, undefined, true);
  assert.ok(mesh.position.x > 2 && mesh.position.z > 2);
  assert.ok(mesh.quaternion.angleTo(calm.quaternion) > .4);
  assert.equal(calm.position.length(), 0);
  const eye = new Vector3(0, 6, 10), look = new Vector3(0, 0, -15), original = eye.clone();
  frameRoadRecovery(eye, look, mesh, car.recovery, car.altitude, false);
  assert.ok(eye.distanceTo(original) > 1);
  frameRoadRecovery(original, look, calm, car.recovery, car.altitude, true);
  assert.deepEqual(original.toArray(), [0, 6, 10]);
});

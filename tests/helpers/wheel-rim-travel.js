import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { CAR_STYLES, makeCar } from '../../src/car-model.js';
import { bindGarageRig } from '../../src/garage-model-rig.ts';
import { updateVehicleWheels } from '../../src/vehicle-wheel-visuals.ts';

const Y = new Vector3(0, 1, 0);

function envelope(rim, part, min = 0, max = Infinity) {
  const matrix = rim.matrixWorld.clone().invert().multiply(part.matrixWorld);
  const vertices = part.geometry.attributes.position, p = new Vector3();
  let radius = 0, front = -Infinity;
  for (let i = 0; i < vertices.count; i++) {
    p.fromBufferAttribute(vertices, i).applyMatrix4(matrix);
    const r = Math.hypot(p.x, p.y);
    if (r < min || r > max) continue;
    radius = Math.max(radius, r);
    front = Math.max(front, p.z);
  }
  assert.ok(Number.isFinite(front), part.name + ' has no measured section');
  return { radius, front };
}

// During a revolution the fixed brake sweeps a cylinder. Every triangle must be
// wholly ahead of it, or on the outside of a tangent plane to the cylinder.
function assertSweptBrake(rim, caliper, label) {
  const { radius, front } = envelope(rim, caliper);
  const { index, attributes: { position } } = rim.geometry;
  const triangle = [new Vector3(), new Vector3(), new Vector3()], axis = new Vector3();
  for (let i = 0; i < index.count; i += 3) {
    triangle.forEach((v, j) => v.fromBufferAttribute(position, index.getX(i + j)));
    if (triangle.every(v => v.z > front)) continue;
    axis.copy(triangle[0]).add(triangle[1]).add(triangle[2]).setZ(0).normalize();
    assert.ok(triangle.every(v => v.dot(axis) > radius), `${label} triangle ${i / 3} fails swept brake clearance`);
  }
}

export function assertWheelTravel(scene, corners, rims, tyres, label) {
  const wheels = corners.map((corner, i) => {
    const wheel = scene.getObjectByName('wheel_' + corner);
    const caliper = wheel.getObjectByName(corner + '_caliper') ?? wheel.getObjectByName('wheel_' + corner + '_caliper');
    const rim = rims[i];
    if (caliper) assertSweptBrake(rim, caliper, label + ' ' + corner);
    const { front } = envelope(rim, tyres[i], .90, 1.001);
    const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1).transformDirection(rim.matrixWorld));
    for (let j = 0; j < 24; j++) {
      const angle = j * Math.PI / 12;
      ray.ray.origin.set(.95 * Math.cos(angle), .95 * Math.sin(angle), 2).applyMatrix4(rim.matrixWorld);
      const [hit] = ray.intersectObject(rim, false);
      assert.ok(hit && rim.worldToLocal(hit.point).z > front, label + ' ' + corner + ' exposed tyre bead');
    }
    return { wheel, corner, rim, caliper, fixed: caliper && wheel.worldToLocal(caliper.getWorldPosition(new Vector3())) };
  });
  const car = makeCar(CAR_STYLES.roadster);
  const rig = bindGarageRig(car, scene);
  try {
    for (let turn = 1; turn <= 24; turn++) {
      const angle = turn * Math.PI / 12;
      const steering = turn < 12 ? -1 : turn < 24 ? 1 : 0;
      updateVehicleWheels(car, { altitude: 0, speed: 2 * Math.PI * .44, steering }, false, 1 / 24);
      rig.update();
      scene.updateMatrixWorld(true);
      for (const { wheel, corner, rim, caliper, fixed } of wheels) {
        const yaw = corner.startsWith('f') ? -.3 * steering : 0;
        const outward = new Vector3(corner.endsWith('l') ? -1 : 1, 0, 0).applyAxisAngle(Y, yaw);
        const spoke = new Vector3(0, -Math.sin(angle), -Math.cos(angle)).applyAxisAngle(Y, yaw);
        assert.ok(new Vector3(0, 0, 1).transformDirection(rim.matrixWorld).distanceTo(outward) < 1e-5, label + ' steering');
        assert.ok(new Vector3(1, 0, 0).transformDirection(rim.matrixWorld).distanceTo(spoke) < 1e-5, label + ' spin');
        if (fixed) assert.ok(wheel.worldToLocal(caliper.getWorldPosition(new Vector3())).distanceTo(fixed) < 1e-5, label + ' fixed brake');
      }
    }
  } finally { rig.dispose(); }
}

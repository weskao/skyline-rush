import { MathUtils, Vector3, type Object3D } from 'three';
import { skyfallWheelContactLift } from './courses/skyfall-wheel-contact.ts';
import type { GraphRenderTravel } from './course-render-pose.ts';

interface WheelPose { altitude: number; steering?: number; speed: number; settleWheelTilt?: boolean }

/** Animate the procedural wheel pivots for road driving and flight. */
export function updateVehicleWheels(mesh: Object3D, pose: WheelPose, rooftop: boolean, dt: number): void {
  let tirePoseChanged = false;
  for (const wheel of mesh.userData.wheels as Object3D[]) {
    const target = (!rooftop && pose.altitude > .8 ? Math.PI / 2.6 : 0) * Math.sign(wheel.position.x);
    const tilt = pose.settleWheelTilt ? target : MathUtils.damp(wheel.rotation.z, target, 7, dt);
    const steer = wheel.position.z < 0 ? -(pose.steering || 0) * .3 : 0;
    tirePoseChanged ||= wheel.rotation.z !== tilt || wheel.rotation.y !== steer;
    wheel.rotation.z = tilt;
    wheel.rotation.y = steer;
    if (wheel.children[2]) wheel.children[2].rotation.x -= pose.speed * dt / .44;
    else if (mesh.userData.rivalDetail) wheel.children[1].rotateY(pose.speed * dt / .44);
  }
  if (tirePoseChanged) mesh.userData.rivalDetail?.syncTires();
}

const up = new Vector3();
/** Keep the visual tyre on the measured surface, without touching race state. */
export function applySkyfallWheelContact(mesh: Object3D, travel: GraphRenderTravel, origin: readonly number[],
  frame: { up: readonly number[] }): void {
  const lift = skyfallWheelContactLift(mesh, travel, origin, frame);
  if (!lift) return;
  mesh.position.addScaledVector(up.fromArray(frame.up), lift);
  mesh.userData.altitude += lift;
}

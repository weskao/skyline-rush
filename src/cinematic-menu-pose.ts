import { Box3, Quaternion, Vector3, type Object3D, type PerspectiveCamera } from 'three';

/** Arc in the car's frame: orbit in radians, lift and dolly in half car lengths. */
export interface MenuArc { orbit: number; lift: number; dolly: number }
/** Car-relative camera pose: position and rotation in the displayed car's local frame. */
export interface MenuPose { position: Vector3; rotation: Quaternion; fov: number; valid: boolean }
export const createMenuPose = (): MenuPose => ({ position: new Vector3(), rotation: new Quaternion(), fov: 49, valid: false });

const UP = new Vector3(0, 1, 0);
// No actor (tests, unsupported scenes): orbit a point this far down the lens, sized like a roadster.
const FALLBACK_DISTANCE = 8, FALLBACK_HALF_LENGTH = 2.2;
const origin = new Vector3(), frame = new Quaternion(), inverse = new Quaternion();
const live = createMenuPose(), pivot = new Vector3(), from = new Vector3(), to = new Vector3();
const twist = new Quaternion(), mixed = new Quaternion(), box = new Box3(), size = new Vector3();
const restore = { position: new Vector3(), rotation: new Quaternion(), fov: 0 };

function carFrame(camera: PerspectiveCamera, actor?: Object3D): void {
  if (actor) {
    actor.updateWorldMatrix(true, false);
    actor.matrixWorld.decompose(origin, frame, size);
  } else {
    origin.set(0, 0, -FALLBACK_DISTANCE).applyQuaternion(camera.quaternion).add(camera.position);
    frame.identity();
  }
  inverse.copy(frame).invert();
}

/** Store the presented camera relative to the car that is on screen. */
export function captureMenuPose(camera: PerspectiveCamera, actor: Object3D | undefined, out: MenuPose): void {
  carFrame(camera, actor);
  out.position.copy(camera.position).sub(origin).applyQuaternion(inverse);
  out.rotation.copy(inverse).multiply(camera.quaternion);
  out.fov = camera.fov;
  out.valid = true;
}

/** Half length and local centre height of the displayed car, measured once per move. */
export function measureCar(actor: Object3D | undefined, out: { halfLength: number; centre: number }): void {
  if (!actor) { out.halfLength = FALLBACK_HALF_LENGTH; out.centre = 0; return; }
  // shortcut: a world AABB inflates a yawed car by up to √2; it only scales the arc amplitude.
  box.setFromObject(actor);
  if (box.isEmpty()) { out.halfLength = FALLBACK_HALF_LENGTH; out.centre = 0; return; }
  box.getSize(size);
  out.halfLength = Math.max(.5, Math.max(size.x, size.z) / 2);
  actor.updateWorldMatrix(true, false);
  out.centre = (box.min.y + box.max.y) / 2 - actor.matrixWorld.elements[13]!;
}

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * Pose the camera from a car-relative start toward the live rig along an orbit about the car.
 * `blend` 0..1 moves start→live; `bump` 0..1..0 scales the authored arc. Restored in `finally`.
 */
export function drawMenuPose<T>(
  camera: PerspectiveCamera, actor: Object3D | undefined, start: MenuPose, car: { halfLength: number; centre: number },
  arc: MenuArc, blend: number, bump: number, lateral: number, presented: MenuPose, submit: () => T,
): T {
  restore.position.copy(camera.position);
  restore.rotation.copy(camera.quaternion);
  restore.fov = camera.fov;
  captureMenuPose(camera, actor, live);
  const begin = start.valid ? start : live;
  pivot.set(0, car.centre, 0);
  from.copy(begin.position).sub(pivot);
  to.copy(live.position).sub(pivot);
  const fromRadius = Math.max(.5, from.length()), toRadius = Math.max(.5, to.length());
  const fromYaw = Math.atan2(from.x, from.z), toYaw = Math.atan2(to.x, to.z);
  const turn = wrap(toYaw - fromYaw), direction = Math.sign(turn) || 1;
  const swing = arc.orbit * lateral * bump * direction;
  const yaw = fromYaw + turn * blend + swing;
  const fromPitch = Math.asin(Math.max(-1, Math.min(1, from.y / fromRadius)));
  const toPitch = Math.asin(Math.max(-1, Math.min(1, to.y / toRadius)));
  const pitch = fromPitch + (toPitch - fromPitch) * blend;
  const radius = fromRadius + (toRadius - fromRadius) * blend + arc.dolly * car.halfLength * bump;
  to.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    .multiplyScalar(radius).add(pivot);
  to.y += arc.lift * car.halfLength * bump;
  twist.setFromAxisAngle(UP, swing);
  camera.position.copy(to).applyQuaternion(frame).add(origin);
  camera.quaternion.copy(frame).multiply(twist.multiply(mixed.copy(begin.rotation).slerp(live.rotation, blend))).normalize();
  camera.fov = begin.fov + (live.fov - begin.fov) * blend;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  try {
    const result = submit();
    captureMenuPose(camera, actor, presented);
    return result;
  } finally {
    camera.position.copy(restore.position);
    camera.quaternion.copy(restore.rotation);
    camera.fov = restore.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}

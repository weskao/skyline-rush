import { Matrix4, Quaternion, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import { createMenuPose, type MenuPose } from './cinematic-menu-pose.ts';
import { PRE_RACE } from './cinematic-shots.ts';

const DEPART_MS = PRE_RACE[0].departFromHomeMs ?? 0;
const UP = new Vector3(0, 1, 0);
// shortcut: orbit a fixed point at body-centre height rather than the measured car; fine for every shipped car.
const PIVOT_HEIGHT = .6;
// The crane holds the aerial shot 16 opens on until this share of the move, then settles onto the descending film.
const SETTLE_FROM = .75;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * Race start from Home, played as the head of shot 16: the film opens on the camera Home presented
 * (relative to the car, with Home's lens) and cranes about the car into the authored aerial.
 * Inside the director's submit, so the camera already holds the film pose; restored in `finally`.
 */
export function createRaceDeparture() {
  const home = createMenuPose(), homeLens = new Matrix4();
  let homeAspect = 0, homeRace: unknown = null, departing = false, apexSet = false;
  const apexEye = new Vector3(), apexQ = new Quaternion(), toward = new Vector3(), towardQ = new Quaternion(), inverse = new Quaternion();
  const origin = new Vector3(), frame = new Quaternion(), scale = new Vector3(), pivot = new Vector3();
  const homeEye = new Vector3(), homeQ = new Quaternion(), homeAim = new Vector3(), filmAim = new Vector3();
  const from = new Vector3(), to = new Vector3(), aim = new Vector3(), look = new Matrix4();
  const lookQ = new Quaternion(), homeRoll = new Quaternion(), filmRoll = new Quaternion();
  const film = { eye: new Vector3(), q: new Quaternion(), fov: 0, projection: new Matrix4(), inverse: new Matrix4() };

  const lookRotation = (out: Quaternion, eye: Vector3, target: Vector3) => out.setFromRotationMatrix(look.lookAt(eye, target, UP));
  const aimOf = (out: Vector3, eye: Vector3, q: Quaternion) => out.set(0, 0, -1).applyQuaternion(q).multiplyScalar(eye.distanceTo(pivot)).add(eye);
  /** The car's position and heading, without its pitch or roll: Home's spot and the grid sit on different grades (Coast: 3.4°). */
  const heading = (actor: Object3D) => {
    actor.updateWorldMatrix(true, false);
    actor.matrixWorld.decompose(origin, frame, scale);
    pivot.set(0, 0, 1).applyQuaternion(frame);
    return frame.setFromAxisAngle(UP, Math.atan2(pivot.x, pivot.z));
  };

  return {
    /** A Home frame: the pose Home presented about the race car (`pose`, in the car's full frame) and its lens. */
    remember(race: unknown, pose: Readonly<MenuPose>, camera: PerspectiveCamera, actor: Object3D) {
      if (!pose.valid) return;
      homeRace = race;
      // Re-express the pose about the car's heading, so a level Home camera stays level on any grid.
      actor.updateWorldMatrix(true, false);
      actor.matrixWorld.decompose(origin, homeQ, scale);
      inverse.copy(heading(actor)).invert().multiply(homeQ);
      home.position.copy(pose.position).applyQuaternion(inverse);
      home.rotation.copy(inverse).multiply(pose.rotation);
      home.fov = pose.fov;
      home.valid = true;
      homeLens.copy(camera.projectionMatrix);
      homeAspect = camera.aspect;
    },
    /** The film starts: only the race Home showed departs from it (not a restart or Race again). */
    begin(race: unknown) { departing = DEPART_MS > 0 && home.valid && race === homeRace; apexSet = false; },
    draw<T>(camera: PerspectiveCamera, actor: Object3D, filmMs: number, submit: () => T): T {
      const u = departing ? Math.max(0, filmMs) / DEPART_MS : 1;
      if (u >= 1) return submit();
      const blend = smooth(u), settle = smooth(Math.max(0, (u - SETTLE_FROM) / (1 - SETTLE_FROM)));
      heading(actor);
      pivot.set(0, PIVOT_HEIGHT, 0).applyQuaternion(frame).add(origin);
      film.eye.copy(camera.position);
      film.q.copy(camera.quaternion);
      film.fov = camera.fov;
      film.projection.copy(camera.projectionMatrix);
      film.inverse.copy(camera.projectionMatrixInverse);
      // shortcut: the apex is the film pose on the first departing frame, the aerial itself when that frame is 0 ms (the prelude's).
      inverse.copy(frame).invert();
      if (!apexSet) { apexSet = true; apexEye.copy(film.eye).sub(origin).applyQuaternion(inverse); apexQ.copy(inverse).multiply(film.q); }
      // Crane toward the aerial, which eases onto the film's live pose late: at u = 1 the target is the film itself.
      toward.copy(apexEye).applyQuaternion(frame).add(origin).lerp(film.eye, settle);
      towardQ.copy(frame).multiply(apexQ).slerp(film.q, settle);
      homeEye.copy(home.position).applyQuaternion(frame).add(origin);
      homeQ.copy(frame).multiply(home.rotation);
      aimOf(homeAim, homeEye, homeQ);
      aimOf(filmAim, toward, towardQ);
      // Orbit about the car (yaw the short way, pitch and radius linearly): the car stays the subject throughout.
      from.copy(homeEye).sub(pivot);
      to.copy(toward).sub(pivot);
      const r0 = Math.max(.5, from.length()), r1 = Math.max(.5, to.length());
      const yaw0 = Math.atan2(from.x, from.z), yaw = yaw0 + wrap(Math.atan2(to.x, to.z) - yaw0) * blend;
      const p0 = Math.asin(from.y / r0), pitch = p0 + (Math.asin(to.y / r1) - p0) * blend;
      const radius = r0 + (r1 - r0) * blend;
      camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(radius).add(pivot);
      // Aim travels from Home's look point to the film's; any roll either end carries is blended on top.
      homeRoll.copy(lookRotation(lookQ, homeEye, homeAim)).invert().multiply(homeQ);
      filmRoll.copy(lookRotation(lookQ, toward, filmAim)).invert().multiply(towardQ);
      aim.lerpVectors(homeAim, filmAim, blend);
      camera.quaternion.copy(lookRotation(lookQ, camera.position, aim)).multiply(homeRoll.slerp(filmRoll, blend)).normalize();
      // Home's lens (FOV, off-axis shift, view window) eases into the film's, element by element.
      if (Math.abs(homeAspect - camera.aspect) < 1e-3) {
        camera.fov = home.fov + (film.fov - home.fov) * blend;
        const out = camera.projectionMatrix.elements, a = homeLens.elements, b = film.projection.elements;
        for (let i = 0; i < 16; i++) out[i] = a[i]! + (b[i]! - a[i]!) * blend;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
      camera.updateMatrixWorld();
      try {
        return submit();
      } finally {
        camera.position.copy(film.eye);
        camera.quaternion.copy(film.q);
        camera.fov = film.fov;
        camera.projectionMatrix.copy(film.projection);
        camera.projectionMatrixInverse.copy(film.inverse);
        camera.updateMatrixWorld();
      }
    },
  };
}

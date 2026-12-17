import { Box3, Vector3, type Object3D, type PerspectiveCamera } from 'three';

/** Fit the actual front-right wheel in the existing camera, not a second render target. */
export function createGarageWheelCamera(car: Object3D, fallback?: Object3D) {
  let pivot = fallback;
  let radius = .42, faceOffset = .13;
  const bounds = new Box3(), center = new Vector3();

  function setModel(model?: Object3D) {
    const wheel = model?.getObjectByName('wheel_fr_spin');
    pivot = wheel ?? fallback;
    radius = .42;
    faceOffset = .13;
    if (!wheel) return;
    // Called once per installed GLB, before wheel motion and rim replacements.
    bounds.setFromObject(wheel);
    if (bounds.isEmpty()) return;
    wheel.getWorldPosition(center);
    radius = Math.max(bounds.max.y - bounds.min.y, bounds.max.z - bounds.min.z) / 2;
    faceOffset = Math.max(0, bounds.max.x - center.x);
  }

  function aim(camera: PerspectiveCamera) {
    if (!pivot || !car.visible) return;
    pivot.getWorldPosition(center);
    center.x += faceOffset;
    const frame = Math.min(1, Math.max(.25, camera.aspect));
    const distance = Math.max(.3, radius) / (.65 * frame * Math.tan(camera.fov * Math.PI / 360));
    camera.position.set(center.x + distance, center.y + distance * .075, center.z - distance * .11);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
  }

  return { setModel, aim };
}

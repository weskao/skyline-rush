import * as THREE from 'three';

export type ScreenBounds = { minX: number; maxX: number; minY: number; maxY: number };

/** Projects the player's car silhouette (wheels included) through a probe camera; world.js owns the showcase framing. */
export function createCarBounds(probe: THREE.PerspectiveCamera, camera: THREE.PerspectiveCamera, player: THREE.Object3D, airflow: () => THREE.Object3D) {
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  const visibleCorners: THREE.Vector3[] = [];
  /** `host` measures another car (a Coming Soon stage draws its own, never `player`) and skips that car's airflow group. */
  function projectedCarBounds(eye: THREE.Vector3, look: THREE.Vector3, measure = true, host?: { car: THREE.Object3D; keep: THREE.Object3D }, fov = 50, visibleOnly = false): ScreenBounds {
    probe.fov = fov;
    probe.aspect = camera.aspect; probe.filmOffset = camera.filmOffset;
    probe.view = camera.view;
    probe.position.copy(eye);
    probe.lookAt(look);
    probe.updateProjectionMatrix();
    probe.updateMatrixWorld(true);
    if (measure) {
      const car = host?.car ?? player, skip = host?.keep ?? airflow();
      car.updateMatrixWorld(true);
      box.makeEmpty();
      visibleCorners.length = 0;
      for (const part of car.children) {
        if (part === skip) continue;
        if (!visibleOnly) { box.expandByObject(part, true); continue; }
        // In the tight automatic portrait shot, project each visible mesh's
        // local box rather than the invisible corners of the aggregate box.
        // These points are built once per scene-fit change, not every frame.
        part.traverseVisible(object => {
          if (!(object instanceof THREE.Mesh) || !object.layers.test(camera.layers)) return;
          if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
          const bounds = object.geometry.boundingBox;
          if (!bounds || bounds.isEmpty()) return;
          for (const x of [bounds.min.x, bounds.max.x])
            for (const y of [bounds.min.y, bounds.max.y])
              for (const z of [bounds.min.z, bounds.max.z]) visibleCorners.push(new THREE.Vector3(x, y, z).applyMatrix4(object.matrixWorld));
        });
        if (!visibleCorners.length) box.expandByObject(part, true);
      }
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const include = () => {
      minX = Math.min(minX, corner.x); maxX = Math.max(maxX, corner.x);
      minY = Math.min(minY, corner.y); maxY = Math.max(maxY, corner.y);
    };
    if (visibleOnly && visibleCorners.length) {
      for (const point of visibleCorners) { corner.copy(point).project(probe); include(); }
    } else {
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z]) { corner.set(x, y, z).project(probe); include(); }
    }
    return { minX, maxX, minY, maxY };
  }
  // The framing search also projects landmark vertices through this probe.
  return { projectedCarBounds, carCorner: corner };
}

import * as THREE from 'three';

/** Projects the visible car silhouette through the last Studio view-projection to clip space. */
export function createGarageBoundsInspector(
  car: THREE.Object3D, keep: THREE.Object3D, studioViewProjection: THREE.Matrix4, articulated: () => boolean,
) {
  return function inspectBounds(camera: THREE.PerspectiveCamera) {
    const bounds = new THREE.Box3().makeEmpty();
    const scratch = new THREE.Box3();
    const point = new THREE.Vector3();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    function addPoint() {
      minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y); maxY = Math.max(maxY, point.y);
    }
    function project(box: THREE.Box3, transform?: THREE.Matrix4) {
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z]) {
            point.set(x, y, z);
            if (transform) point.applyMatrix4(transform);
            point.applyMatrix4(studioViewProjection);
            addPoint();
          }
    }
    const inFrame = () => minX > -0.94 && maxX < 0.94 && minY > -0.94 && maxY < 0.94;
    const visibleMeshes: THREE.Mesh[] = [];
    car.updateWorldMatrix(true, true);
    for (const part of car.children) if (part !== keep) part.traverseVisible(object => {
      // The live GLB hides the procedural body by camera layer. Measuring its
      // invisible fallback would report the same framing for different cars.
      if (!(object instanceof THREE.Mesh) || !object.layers.test(camera.layers)) return;
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      const box = object.geometry.boundingBox;
      if (!box || box.isEmpty()) return;
      // An opened door or wing does not extend across the full car length.
      // Project each oriented part, rather than counting the empty corners of their combined box.
      visibleMeshes.push(object);
      if (articulated()) project(box, object.matrixWorld);
      else bounds.union(scratch.copy(box).applyMatrix4(object.matrixWorld));
    });
    if (!bounds.isEmpty()) project(bounds);
    if (!Number.isFinite(minX)) return { minX: 0, maxX: 0, minY: 0, maxY: 0, inFrame: false };
    if (!inFrame()) {
      // Use the silhouette to confirm clipping. Keep the same neutral-box fill metric across zoom levels.
      const neutralBounds = articulated() ? null : { minX, maxX, minY, maxY };
      minX = minY = Infinity; maxX = maxY = -Infinity;
      const worldProjection = new THREE.Matrix4();
      for (const mesh of visibleMeshes) {
        const positions = mesh.geometry.getAttribute('position');
        worldProjection.multiplyMatrices(studioViewProjection, mesh.matrixWorld);
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i).applyMatrix4(worldProjection);
          addPoint();
          // Bounds only grow, so the first vertex past the margin settles a non-articulated miss.
          if (neutralBounds && !inFrame()) return { ...neutralBounds, inFrame: false };
        }
      }
      if (neutralBounds) return { ...neutralBounds, inFrame: inFrame() };
    }
    return { minX, maxX, minY, maxY, inFrame: inFrame() };
  };
}

import { photoFov } from './photo-export.ts';

export function normalizePhotoView(options: { angle: number; fov: number; sky: string } | null | undefined) {
  if (!options) return null;
  const angle = Number.isFinite(options.angle) ? options.angle : 0;
  return { angle: angle * Math.PI / 180, fov: photoFov(options.fov), sky: options.sky };
}

/** A private studio pass can prepare a base camera without moving the next live frame. */
export function preserveCameraView<T>(camera: import('three').PerspectiveCamera, render: () => T): T {
  const { fov, filmOffset } = camera;
  const position = camera.position.clone(), rotation = camera.quaternion.clone();
  const view = camera.view ? { ...camera.view } : null;
  try { return render(); } finally {
    camera.position.copy(position);
    camera.quaternion.copy(rotation);
    camera.fov = fov;
    camera.filmOffset = filmOffset;
    camera.view = view;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}

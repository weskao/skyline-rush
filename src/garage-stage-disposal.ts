import * as THREE from 'three';
import type { createAeroVFX } from './aero-vfx.js';

export function disposeGarageStageAero(aero: Pick<ReturnType<typeof createAeroVFX>, 'group' | 'worldEffects'>): void {
  // Aero geometry is per-stage, unlike globally shared car-model geometry.
  const released = new Set<THREE.BufferGeometry>();
  const releaseVfx = (geometry: THREE.BufferGeometry) => {
    if (released.has(geometry)) return;
    released.add(geometry);
    geometry.dispose();
  };
  aero.group.traverse(object => {
    if (object instanceof THREE.Mesh) releaseVfx(object.geometry);
  });
  aero.worldEffects.traverse(object => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.LineSegments) {
      releaseVfx(object.geometry);
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(material => material.dispose());
    }
  });
}

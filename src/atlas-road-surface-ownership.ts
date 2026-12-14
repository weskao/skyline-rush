import type { MeshStandardMaterial } from 'three';

interface AtlasSurfaceOwnership {
  original: MeshStandardMaterial['onBeforeCompile'];
  key: MeshStandardMaterial['customProgramCacheKey'];
  orbitalWorldTour: boolean;
}

/** Restore the native road material and retire stale Cosmic uniform bindings. */
export function releaseAtlasRoadSurface<State extends AtlasSurfaceOwnership>(
  material: MeshStandardMaterial, state: State | undefined, live: WeakMap<MeshStandardMaterial, State>,
): boolean {
  if (!state) return false;
  material.onBeforeCompile = state.original;
  material.customProgramCacheKey = state.key;
  // Three caches a program key per material; switching back after the base
  // program does not rebind newly installed atlas uniform objects. Retire
  // the old bindings when dropping an absolute Cosmic road profile so the
  // next High view cannot retain the previous runout's coordinate origin.
  if (state.orbitalWorldTour) material.dispose();
  material.needsUpdate = true;
  live.delete(material);
  return true;
}

import { SRGBColorSpace, TextureLoader } from 'three';
import type { Scene, Texture, Mesh } from 'three';

/** A single on-demand stage plate, behind the live car. No race/film asset or extra renderer. */
export function createGarageStudioBackdrop(scene: Scene, stageMeshes: readonly Mesh[]) {
  const fallback = scene.background;
  let plate: Texture | undefined;
  let requested = false, disposed = false, applied = false, lastAspect = 0;
  function show(enabled: boolean, aspect: number) {
    if (enabled && !requested && typeof document !== 'undefined') {
      requested = true;
      new TextureLoader().load(`${import.meta.env.BASE_URL}feature-assets/garage-studio-design/showroom.webp`, texture => {
        if (disposed) { texture.dispose(); return; }
        texture.colorSpace = SRGBColorSpace;
        plate = texture;
      }, undefined, () => { /* Keep the existing geometry and dark background when the optional plate fails. */ });
    }
    const next = enabled && !!plate;
    if (next !== applied) {
      applied = next;
      scene.background = next ? plate! : fallback;
      for (const mesh of stageMeshes) mesh.visible = !next;
    }
    if (!applied || !plate || !(aspect > 0) || aspect === lastAspect) return;
    lastAspect = aspect;
    const ratio = plate.image.width / plate.image.height;
    const x = Math.min(1, aspect / ratio), y = Math.min(1, ratio / aspect);
    plate.repeat.set(x, y);
    plate.offset.set((1 - x) / 2, (1 - y) / 2);
  }
  return { show, dispose() { disposed = true; plate?.dispose(); } };
}

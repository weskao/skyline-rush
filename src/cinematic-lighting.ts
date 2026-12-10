import type { Mesh, MeshStandardMaterial, Object3D } from 'three';

/** One practical from the existing car. It allocates no GPU resource and never alters the user's paint. */
export function createIgnitionPractical(hero: Object3D) {
  let lamps: MeshStandardMaterial[] | null = null;
  let values: number[] = [];
  return {
    clear() { if (lamps) { lamps = null; values = []; } },
    draw<T>(shot: string | null, progress: number, submit: () => T): T {
      if (shot !== '01-awakening') return submit();
      if (!lamps) {
        const found = new Set<MeshStandardMaterial>();
        hero.traverseVisible(node => {
          if (!/^headlamp$|roadster triangular headlamp/i.test(node.name)) return;
          const mesh = node as Mesh;
          if (!mesh.isMesh) return;
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
            if ((material as MeshStandardMaterial).isMeshStandardMaterial) found.add(material as MeshStandardMaterial);
          }
        });
        lamps = [...found];
      }
      // Ease the practical up in the first half of the shot, without an independent timer.
      const t = Math.max(0, Math.min(1, progress / .52));
      const mix = t * t * (3 - 2 * t), gain = .05 * (1 - mix) + 2.4 * mix;
      for (const [i, lamp] of lamps.entries()) { values[i] = lamp.emissiveIntensity; lamp.emissiveIntensity *= gain; }
      try { return submit(); } finally { for (const [i, lamp] of lamps.entries()) lamp.emissiveIntensity = values[i]!; }
    },
  };
}

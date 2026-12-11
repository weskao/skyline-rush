import { Color, type Mesh, type MeshStandardMaterial, type Object3D } from 'three';

const ignitionTint = new Color('#a6ebff');

/** One practical from the existing car. It allocates no GPU resource and never alters the user's paint. */
export function createIgnitionPractical(hero: Object3D) {
  let lamps: MeshStandardMaterial[] | null = null;
  let blade: Mesh | undefined;
  let activeModel: Object3D | undefined;
  let values: Array<{ tint: Color; intensity: number }> = [];
  return {
    clear() { if (lamps) { lamps = null; blade = undefined; activeModel = undefined; values = []; } },
    draw<T>(shot: string | null, progress: number, submit: () => T, hdr = false): T {
      if (shot !== '01-awakening') return submit();
      const model = hero.children.find(part => part.userData.garageModel);
      if (!lamps || activeModel !== model) {
        activeModel = model;
        blade = undefined;
        const found = new Set<MeshStandardMaterial>();
        hero.traverseVisible(node => {
          if (!/^(headlamp|roadster front light blade|roadster triangular headlamp)$/i.test(node.name)) return;
          const mesh = node as Mesh;
          if (!mesh.isMesh || !mesh.layers.isEnabled(0)) return;
          if (mesh.name === 'Roadster front light blade') blade = mesh;
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
            if ((material as MeshStandardMaterial).isMeshStandardMaterial) found.add(material as MeshStandardMaterial);
          }
        });
        lamps = [...found];
        values = lamps.map(() => ({ tint: new Color(), intensity: 0 }));
      }
      // Ease the practical up in the first half of the shot, without an independent timer.
      const t = Math.max(0, Math.min(1, progress / .52));
      const mix = t * t * (3 - 2 * t), gain = .05 * (1 - mix) + (hdr ? 4.3 : 2.4) * mix;
      for (const [i, lamp] of lamps.entries()) {
        const old = values[i]!;
        old.intensity = lamp.emissiveIntensity;
        old.tint.copy(lamp.emissive);
        lamp.emissiveIntensity *= gain;
        lamp.emissive.lerp(ignitionTint, mix);
      }
      const bladeDepth = blade?.position.z;
      // The close lens can otherwise hide the razor-thin strip behind the lip.
      // Offset only the existing procedural lens on the cinematic frame.
      if (blade && bladeDepth !== undefined) blade.position.z = bladeDepth - .022;
      try { return submit(); } finally {
        if (blade && bladeDepth !== undefined) {
          blade.position.z = bladeDepth;
          blade.updateMatrixWorld();
        }
        for (const [i, lamp] of lamps.entries()) {
          const old = values[i]!;
          lamp.emissiveIntensity = old.intensity;
          lamp.emissive.copy(old.tint);
        }
      }
    },
  };
}

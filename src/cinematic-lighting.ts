import { Color, type Mesh, type MeshPhysicalMaterial, type MeshStandardMaterial, type Object3D, type DirectionalLight } from 'three';
import { hasFittedFrontLens } from './car-running-lights.ts';

const ignitionTint = new Color('#a6ebff');
// The Cyan Widebody GLBs batch their front lenses into a single named mesh.
const ignitionLens = /^(headlamp|roadster front light blade|roadster triangular headlamp|static_cyan_gt_lamp)$/i;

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
          if (!ignitionLens.test(node.name)) return;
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

/**
 * A car without an authored front lamp (Riftfin's slits share the body trim, Solar's
 * lamps are painted in its atlas) has no lens to ignite. Reveal the real contour
 * instead, using the same studio key and shader light count.
 */
export function createIgnitionContour(actor: Object3D, key: DirectionalLight) {
  const position = key.position.clone();
  let intensity = key.intensity;
  const restore = () => {
    key.position.copy(position);
    key.intensity = intensity;
  };
  return (progress: number): (() => void) | undefined => {
    if (!(progress > 0 && progress < 1) ||
      !actor.children.some(model => model.visible && hasFittedFrontLens(model.userData.garageModel))) return;
    // Zero-slope in/out keeps the unchanged key at both shot seams.
    const pulse = Math.sin(Math.PI * progress) ** 2;
    position.copy(key.position);
    intensity = key.intensity;
    key.position.set(
      position.x + (-4 + 7 * progress - position.x) * pulse,
      position.y + (4 - position.y) * pulse,
      position.z + (-6 - position.z) * pulse,
    );
    key.intensity += 1.55 * pulse;
    return restore;
  };
}

/** Broaden the flight's sun reflection without changing the car's paint, wheel detail or the scene's lighting. */
export function createFlightHighlightControl(hero: Object3D) {
  let model: Object3D | undefined;
  let finishes: Array<{ material: MeshPhysicalMaterial; paint: number; coat: number }> | undefined;
  return {
    clear() { finishes = undefined; },
    draw<T>(progress: number, submit: () => T): T {
      const t = Math.max(0, Math.min(1, progress / .18, (1 - progress) / .24));
      if (!t) return submit();
      const activeModel = hero.children.find(child => child.userData.garageModel);
      if (!finishes || model !== activeModel) {
        model = activeModel;
        const coated = new Set<MeshPhysicalMaterial>();
        hero.traverseVisible(node => {
          const mesh = node as Mesh;
          if (!mesh.isMesh || !mesh.layers.isEnabled(0)) return;
          const values = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const material of values as MeshPhysicalMaterial[])
            if (material?.isMeshPhysicalMaterial && material.clearcoat > 0) coated.add(material);
        });
        finishes = [...coated].map(material => ({ material, paint: 0, coat: 0 }));
      }
      const gain = t * t * (3 - 2 * t);
      for (const entry of finishes) {
        const { material } = entry;
        entry.paint = material.roughness;
        entry.coat = material.clearcoatRoughness;
        material.roughness += Math.max(0, .54 - entry.paint) * gain;
        material.clearcoatRoughness += Math.max(0, .60 - entry.coat) * gain;
      }
      try { return submit(); } finally {
        for (const { material, paint, coat } of finishes) {
          material.roughness = paint;
          material.clearcoatRoughness = coat;
        }
      }
    },
  };
}

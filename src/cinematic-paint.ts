import { Color, type Mesh, type MeshStandardMaterial, type Object3D } from 'three';
import { PAINTS } from './appearance.ts';

export const OPENING_PAINT_SHOT = '04-orbital-camera';
// Shot progress at which the body turns through the key light; each change blends across BLEND either side.
const FILM_PAINTS = [PAINTS.crimson!, PAINTS.cobalt!], CHANGES = [.2, .47, .74], BLEND = .07;
const tints = FILM_PAINTS.map(paint => new Color(paint.paint));

/** 0 is the player's own finish, 1 and 2 the film's two paints, 3 the player's own again; fractions are mid-change. */
export function openingPaintAt(progress: number): number {
  let stage = 0;
  for (const at of CHANGES) {
    const t = Math.max(0, Math.min(1, (progress - at) / (2 * BLEND) + .5));
    stage += t * t * (3 - 2 * t);
  }
  return stage;
}

/** Shows existing paints on the real body during the orbit. Nothing is equipped: the finish is restored in the same draw. */
export function createOpeningPaint(hero: Object3D) {
  let paints: MeshStandardMaterial[] | null = null, activeModel: Object3D | undefined;
  let own: Array<{ tint: Color; metalness: number; roughness: number }> = [];
  const isModel = (part: Object3D) => part.userData.garageModel;
  function collect(model: Object3D | undefined) {
    activeModel = model;
    const found = new Set<MeshStandardMaterial>();
    const body = (hero.userData.body as Mesh | undefined)?.material;
    hero.traverse(node => {
      for (const material of [(node as Mesh).material ?? []].flat()) {
        if (material === body || material.name.endsWith('_paint')) found.add(material as MeshStandardMaterial);
      }
    });
    paints = [...found];
    own = paints.map(() => ({ tint: new Color(), metalness: 0, roughness: 0 }));
  }
  return {
    clear() { paints = null; activeModel = undefined; own = []; },
    draw<T>(shot: string | null, progress: number, submit: () => T): T {
      const stage = shot === OPENING_PAINT_SHOT ? openingPaintAt(progress) : 0;
      if (stage <= 0 || stage >= 3) return submit();
      const model = hero.children.find(isModel);
      if (!paints || activeModel !== model) collect(model);
      // Between two finishes: `from`/`to` index the film paints, -1 is the player's own.
      const step = Math.min(2, Math.floor(stage)), mix = stage - step, from = step - 1, to = step === 2 ? -1 : step;
      for (const [i, material] of paints!.entries()) {
        const kept = own[i]!;
        kept.tint.copy(material.color);
        kept.metalness = material.metalness;
        kept.roughness = material.roughness;
        const a = FILM_PAINTS[from] ?? kept, b = FILM_PAINTS[to] ?? kept;
        if (from >= 0) material.color.copy(tints[from]!);
        material.color.lerp(to >= 0 ? tints[to]! : kept.tint, mix);
        material.metalness = a.metalness + (b.metalness - a.metalness) * mix;
        material.roughness = a.roughness + (b.roughness - a.roughness) * mix;
      }
      try { return submit(); } finally {
        for (const [i, material] of paints!.entries()) {
          const kept = own[i]!;
          material.color.copy(kept.tint);
          material.metalness = kept.metalness;
          material.roughness = kept.roughness;
        }
      }
    },
  };
}

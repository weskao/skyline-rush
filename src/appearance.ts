import type { Mesh, MeshStandardMaterial, Object3D } from 'three';
// Paint catalog; `stars` is the total best-run stars (summed over tracks) that unlocks it. Visual only.
/** matte: a flat finish; the paint drops the car material's clearcoat while it is worn. */
export interface PaintPreset { name: string; paint: string; light: [number, number, number]; stars: number; metalness: number; roughness: number; matte?: true }
export const PAINTS: Record<string, PaintPreset> = {
  pearl: { name: 'Pearl', paint: '#e6e9e7', light: [2.2, 0.02, 0.05], stars: 0, metalness: 0.56, roughness: 0.19 },
  crimson: { name: 'Deep Crimson', paint: '#9a1424', light: [2.4, 0.02, 0.05], stars: 0, metalness: 0.74, roughness: 0.17 },
  'matte-gray': { name: 'Matte Gray', paint: '#45484c', light: [2.2, 0.02, 0.05], stars: 0, metalness: 0.08, roughness: 0.82, matte: true },
  // Rarer real-world car colours come early; the most wanted (blue, black) are the long chase.
  aurora: { name: 'Aurora', paint: '#a9c5a0', light: [1.8, 0.15, 2.2], stars: 3, metalness: 0.72, roughness: 0.16 },
  glacier: { name: 'Glacier', paint: '#72bbdb', light: [0.15, 1.8, 2.2], stars: 6, metalness: 0.68, roughness: 0.18 },
  coral: { name: 'Coral', paint: '#ef765f', light: [2.2, 0.6, 0.04], stars: 10, metalness: 0.62, roughness: 0.18 },
  cobalt: { name: 'Cobalt', paint: '#2456c4', light: [1.5, 1.9, 2.4], stars: 16, metalness: 0.78, roughness: 0.16 },
  obsidian: { name: 'Obsidian', paint: '#1b1e23', light: [2.4, 0.02, 0.05], stars: 24, metalness: 0.82, roughness: 0.14 },
};
export const ownedPaints = (totalStars: number): string[] => Object.keys(PAINTS).filter(id => PAINTS[id].stars <= (totalStars || 0));

interface Coated { clearcoat?: number; userData: Record<string, unknown> }
interface PaintMaterial extends Coated { color: { set(color: string): unknown }; metalness: number; roughness: number }
/** A matte paint zeroes the clearcoat; a glossy one restores the material's own. `userData.matte` lets GLB copies follow. */
export function setMatte(material: Coated, matte: boolean): void {
  material.userData.matte = matte;
  if (material.clearcoat === undefined) return;
  material.userData.paintClearcoat ??= material.clearcoat;
  material.clearcoat = matte ? 0 : material.userData.paintClearcoat as number;
}
/** Writes a paint onto a car body material. */
export function applyPaintFinish(material: PaintMaterial, paint: PaintPreset, roughness = paint.roughness): void {
  material.color.set(paint.paint);
  material.metalness = paint.metalness;
  material.roughness = roughness;
  setMatte(material, paint.matte === true);
}
/** Paints a car model that has no procedural body to follow (the car premiere): every `<x>_paint` material. */
export function paintCarModel(root: Object3D, paint: PaintPreset): void {
  root.traverse(object => {
    for (const material of [(object as Mesh).material ?? []].flat()) {
      if (material.name.endsWith('_paint')) applyPaintFinish(material as MeshStandardMaterial, paint);
    }
  });
}

import { isCarContentAvailable } from './car-release-availability.ts';
import { bindSolarStripes, prepareSolarPosition } from './solar-livery.ts';
import type { Material, Mesh, MeshStandardMaterial, Object3D } from 'three';
// Paint catalog; `stars` is the total best-run stars (summed over tracks) that unlocks it. Visual only.
/** matte: a flat finish; the paint drops the car material's clearcoat while it is worn. */
export interface PaintPreset { name: string; paint: string; light: [number, number, number]; stars: number; metalness: number; roughness: number; matte?: true }
export const PAINTS: Record<string, PaintPreset> = {
  pearl: { name: 'Pearl', paint: '#e6e9e7', light: [2.2, 0.02, 0.05], stars: 0, metalness: 0.56, roughness: 0.19 },
  crimson: { name: 'Deep Crimson', paint: '#9a1424', light: [2.4, 0.02, 0.05], stars: 0, metalness: 0.74, roughness: 0.17 },
  'matte-gray': { name: 'Matte Gray', paint: '#52575f', light: [2.2, 0.02, 0.05], stars: 0, metalness: 0.08, roughness: 0.82, matte: true },
  'eclipse-yellow': { name: 'Solar Sprint', paint: '#ffcf12', light: [2.4, 0.04, 0.04], stars: 0, metalness: 0.56, roughness: 0.27 },
  // Rarer real-world car colours come early; the most wanted (blue, black) are the long chase.
  aurora: { name: 'Aurora', paint: '#a9c5a0', light: [1.8, 0.15, 2.2], stars: 3, metalness: 0.72, roughness: 0.16 },
  glacier: { name: 'Glacier', paint: '#72bbdb', light: [0.15, 1.8, 2.2], stars: 6, metalness: 0.68, roughness: 0.18 },
  coral: { name: 'Coral', paint: '#ef765f', light: [2.2, 0.6, 0.04], stars: 10, metalness: 0.62, roughness: 0.18 },
  cobalt: { name: 'Cobalt', paint: '#2456c4', light: [1.5, 1.9, 2.4], stars: 16, metalness: 0.78, roughness: 0.16 },
  obsidian: { name: 'Obsidian', paint: '#1b1e23', light: [2.4, 0.02, 0.05], stars: 24, metalness: 0.82, roughness: 0.14 },
};
export const AVAILABLE_PAINTS = Object.fromEntries(Object.entries(PAINTS).filter(([id]) => isCarContentAvailable(id)));
export const ownedPaints = (totalStars: number): string[] => Object.keys(AVAILABLE_PAINTS).filter(id => PAINTS[id].stars <= (totalStars || 0));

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
  material.userData.solarSprint = paint.paint === PAINTS['eclipse-yellow']!.paint;
  material.metalness = paint.metalness;
  material.roughness = roughness;
  setMatte(material, paint.matte === true);
}
/** Body-frame height where the Solar badge ends and the lip lamp above it may glow. */
export const SOLAR_BADGE_TOP = 0.103;
/** Solar's single atlas includes windows, carbon and gold. Solar Sprint keeps the factory livery. */
export function bindLivery(material: Material): void {
  const factory = (material as MeshStandardMaterial).color.clone().set(PAINTS['eclipse-yellow']!.paint).toArray().join(',');
  if (material.name !== 'solar_paint') return bindSolarStripes(material, factory);
  const key = material.customProgramCacheKey();
  if (key.endsWith(':solar')) return;
  const previous = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => key + ':solar';
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    shader.vertexShader = 'varying vec3 vSolarBody;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSolarBody = position;');
    shader.fragmentShader = 'varying vec3 vSolarBody;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      #ifdef USE_MAP
        vec3 base = sampledDiffuseColor.rgb;
        // Both LODs use the same quantized body frame. Isolate the red lenses and lip lamp, excluding the badge and reflectors.
        float solarSide = max(step(0.145, abs(vSolarBody.x)), step(${SOLAR_BADGE_TOP}, vSolarBody.y));
        float solarLens = step(0.74, vSolarBody.z) * solarSide * step(0.04, vSolarBody.y);
        totalEmissiveRadiance *= solarLens * smoothstep(0.01, 0.09, base.r - 3.0 * max(base.g, base.b));
        float solarMask = smoothstep(0.02, 0.12, min(base.r, base.g) - base.b);
        float repaint = smoothstep(0.0, 0.1, distance(diffuse, vec3(${factory})));
        diffuseColor.rgb = mix(base, diffuse * base.r, solarMask * repaint);
      #endif`);
  };
}
/** Paints a car model that has no procedural body to follow (the car premiere): every `<x>_paint` material. */
export function paintCarModel(root: Object3D, paint: PaintPreset): void {
  root.traverse(object => {
    for (const material of [(object as Mesh).material ?? []].flat()) {
      if (material.name.endsWith('_paint')) {
        if (material.name === 'solar_paint') bindLivery(material);
        else if (paint.paint === PAINTS['eclipse-yellow']!.paint) {
          prepareSolarPosition(object as Mesh, root);
          bindLivery(material);
        }
        applyPaintFinish(material as MeshStandardMaterial, paint);
      }
    }
  });
}

import type { MeshStandardMaterial } from 'three';
import type { VfxQuality } from './vfx-settings.ts';

export const canyonRockDetail = (quality: VfxQuality) => quality === 'high' ? 1 : quality === 'medium' ? .65 : 0;

/** Baked palette remains visible on Low. Instanced positions exclude the moving render origin. */
export function applyCanyonRockPatina(material: MeshStandardMaterial, strength: {value:number}) {
  material.customProgramCacheKey = () => 'canyon-sandstone-patina-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasSandstoneDetail = strength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCanyonStone;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vCanyonStone = (instanceMatrix * vec4(position, 1.)).xyz;
        #else
          vCanyonStone = position;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCanyonStone; uniform float atlasSandstoneDetail;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (atlasSandstoneDetail > 0.) {
          vec3 p = vCanyonStone;
          float phase = p.y * 2.1 + .048 * p.z + sin(p.x * .21 + p.z * .19) + .61 * sin(p.x * .39 - p.z * .44);
          float fracture = p.x * .79 + p.z * .68 + 1.26 * sin(p.y * .23 + p.z * .36);
          float layers = sin(phase);
          float thin = smoothstep(.62, .94, -layers);
          float breaks = smoothstep(.02, .72, sin(p.y * .37 + p.x * .34 - p.z * .17));
          float cracks = breaks * smoothstep(.84, .99, sin(fracture));
          // Thin mineral bands and vertical erosion, softened before pixels start to shimmer.
          float readable = 1. - smoothstep(.38, 2.9, max(fwidth(phase), fwidth(fracture)));
          float shade = atlasSandstoneDetail * readable;
          diffuseColor.rgb *= 1. + shade * (.14 * layers - .30 * thin - .17 * cracks);
          diffuseColor.rgb += shade * max(0., layers) * vec3(.054, .023, .008);
        }`);
  };
}

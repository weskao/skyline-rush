import { Vector4, type MeshStandardMaterial } from 'three';
import type { Vec3 } from './volcanic-crown.ts';

/** Eroded strata and warm reflection on the existing open gallery, without
 * roofs, decals, textures or extra dynamic lights. */
export function addVolcanicGalleryStone(material: MeshStandardMaterial, origin: Vec3, right: Vec3) {
  const enabled = { value: 1 };
  const bank = { value: new Vector4(origin[0], origin[2], right[0], right[2]) };
  material.customProgramCacheKey = () => 'volcanic-gallery-stone-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasGalleryStoneEnabled = enabled;
    shader.uniforms.atlasGalleryStoneBank = bank;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 atlasGalleryStoneWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\natlasGalleryStoneWorld = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 atlasGalleryStoneWorld;
        uniform float atlasGalleryStoneEnabled;
        uniform vec4 atlasGalleryStoneBank;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 atlasStone = atlasGalleryStoneWorld;
        vec2 atlasBankPlane = atlasStone.xz - atlasGalleryStoneBank.xy;
        float atlasHotBank = smoothstep(-36., 32., dot(atlasBankPlane, atlasGalleryStoneBank.zw));
        float atlasGalleryBounce = 0.;
        if (atlasGalleryStoneEnabled > .5) {
          // World coordinates keep the fault texture aligned across streamed seams.
          float flow = dot(atlasStone.xz, vec2(.19,.31));
          float across = dot(atlasStone.xz, vec2(.37,-.23));
          float joint = sin(flow*.94)*.37 + sin(across*.86 + atlasStone.y*.19)*.26;
          float layer = atlasStone.y*.34 + flow*.10 + joint;
          float width = fwidth(layer);
          float fade = 1.-smoothstep(.15,.63,width);
          float seamDistance = abs(fract(layer)-.5);
          float flake = sin(flow*1.07 + atlasStone.y*.43) * sin(across*1.2 - atlasStone.y*.37);
          float chipped = smoothstep(-.40,.56,flake + joint*.35);
          float atlasBasaltSeam = (1.-smoothstep(.024,.09+min(.18,width),seamDistance))*fade*chipped;
          float pockets = smoothstep(.12,.68,flake*.66 + .31*sin(flow*.47 + across*.82));
          float seamHeat = (1.-smoothstep(.12,.32,seamDistance))*pockets*fade;
          atlasGalleryBounce = (.07 + pockets*.24 + seamHeat*.11) * (.15 + .85*atlasHotBank);
          diffuseColor.rgb *= 1.0 + (.06*chipped - .27*atlasBasaltSeam)*fade;
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(.21,.044,.013)*atlasGalleryBounce;`);
  };
  return (active: boolean) => { enabled.value = Number(active); };
}

import type { MeshStandardMaterial } from 'three';

/** Reuse the opaque shortcut slab; its top surface keeps the original material. */
export function addStormlineShortcutSoffit(material: MeshStandardMaterial, enabled: { value: number }): void {
  material.customProgramCacheKey = () => 'stormline-shortcut-soffit-v2';
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasStormlineSoffit = enabled;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStormlineSoffit;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStormlineSoffit = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStormlineSoffit; uniform float atlasStormlineSoffit;')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        if (atlasStormlineSoffit > .5 && vStormlineSoffit.y < 3.2) {
          float panel = vStormlineSoffit.x / 8.5;
          float jointDistance = abs(fract(panel + .5) - .5);
          float jointAA = clamp(fwidth(panel), .002, .07);
          float joint = 1. - smoothstep(.009, .009 + jointAA, jointDistance);
          diffuseColor.rgb *= 1.08 - .45 * joint;
        } else if (atlasStormlineSoffit > .5 && vStormlineSoffit.y > 4.5) {
          float height = vStormlineSoffit.y-5.;
          float stormlineEndFaceBand = smoothstep(.62,.74,height)*(1.-smoothstep(.86,.95,height));
          diffuseColor.rgb *= 1.07 + .48 * stormlineEndFaceBand;
        }
      `)
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        if (atlasStormlineSoffit > .5 && abs(vStormlineSoffit.y) <= 1.) {
          float fixture = abs(fract(vStormlineSoffit.x / 18. + .5) - .5);
          float rail = abs(abs(vStormlineSoffit.y) - .57);
          float stormlineSoffitGuide = (1. - smoothstep(.056,.074,fixture))
            * (1. - smoothstep(.054,.080,rail));
          totalEmissiveRadiance += vec3(.48,.30,.13) * stormlineSoffitGuide;
        } else if (atlasStormlineSoffit > .5 && vStormlineSoffit.y > 4.5) {
          totalEmissiveRadiance *= .43;
        }
      `);
  };
}

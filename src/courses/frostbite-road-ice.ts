import type { MeshStandardMaterial } from 'three';

/** The course carries absolute positions before its camera rebasing. Use those
 * as the ice texture coordinates so streamed seams and frames stay locked. */
export function addFrostbiteRoadIce(material: MeshStandardMaterial) {
  const strength = { value: 1 };
  material.customProgramCacheKey = () => 'frostbite-road-ice-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasIceStrength = strength;
    shader.vertexShader = 'varying vec2 atlasIcePosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\natlasIcePosition = position.xz;');
    shader.fragmentShader = 'varying vec2 atlasIcePosition;\nuniform float atlasIceStrength;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float atlasPolish = 0.0;
        if (atlasIceStrength > .0) {
          vec2 ice = atlasIcePosition * vec2(.123,.147);
          float iceGrain = sin(ice.x * 1.21 + sin(ice.y * .56)) * cos(ice.y*.82 - ice.x*.21);
          atlasPolish = atlasIceStrength * smoothstep(-.45,.69,iceGrain);
          vec2 iceFilter = fwidth(ice);
          float fine = 1.0 - smoothstep(.19,.63,max(iceFilter.x,iceFilter.y));
          float stress = abs(fract(ice.x * .87 + ice.y*.58 + sin(ice.y*.33)*.73) - .5);
          float frostVein = (1.0 - smoothstep(.012,.049,stress)) * fine * (1.0 - atlasPolish*.58);
          diffuseColor.rgb = diffuseColor.rgb*(1.0 - .20*atlasPolish) + vec3(.022,.039,.053)*frostVein;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor,.18,atlasPolish*.84);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (atlasPolish > .0) {
          float glancing = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
          totalEmissiveRadiance += vec3(.042,.086,.103)*glancing*glancing*atlasPolish;
        }`);
  };
  return strength;
}

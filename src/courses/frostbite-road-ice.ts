import type { MeshStandardMaterial } from 'three';

/** The course carries absolute positions before its camera rebasing. Use those
 * as the ice texture coordinates so streamed seams and frames stay locked. */
export function addFrostbiteRoadIce(material: MeshStandardMaterial) {
  const strength = { value: 1 };
  material.customProgramCacheKey = () => 'frostbite-road-ice-v3';
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasIceStrength = strength;
    shader.vertexShader = 'varying vec2 atlasIcePosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\natlasIcePosition = position.xz;');
    shader.fragmentShader = 'varying vec2 atlasIcePosition;\nuniform float atlasIceStrength;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float glaze = 0.0;
        float powderBank = 0.0;
        if (atlasIceStrength > .0) {
          vec2 ice = atlasIcePosition * vec2(.123,.147);
          float iceGrain = sin(ice.x * 1.21 + sin(ice.y * .56)) * cos(ice.y*.82 - ice.x*.21);
          float pressure = ice.x * .87 + ice.y*.58 + sin(ice.y*.33)*.73;
          float split = sin(ice.y*.73 - ice.x*.24);
          // Filter the continuous field before fract, so the cell boundary cannot spike derivatives.
          float footprint = max(fwidth(pressure),fwidth(split)*.4);
          float fine = 1.0 - smoothstep(.073,.35,footprint);
          float stress = abs(fract(pressure) - .5);
          float fork = abs(fract(pressure + max(0.0,split)*.23) - .5);
          float pressureCore = 1.0 - smoothstep(.018,.065,stress);
          float pressureBranch = (1.0 - smoothstep(.011,.040,fork)) * smoothstep(.25,.8,split);
          float seam = max(pressureCore,pressureBranch*.57)*fine*atlasIceStrength;
          // White, rough frost builds up alongside stress seams and gives way to smoother blue ice.
          powderBank = atlasIceStrength * (1.0 - smoothstep(-.64,.12,iceGrain))
            * mix(.33,1.0,(1.0 - smoothstep(.055,.24,stress))*fine);
          glaze = atlasIceStrength * smoothstep(-.40,.54,iceGrain) * (1.0 - powderBank);
          diffuseColor.rgb = diffuseColor.rgb*(1.0 - .18*glaze)
            + vec3(.026,.042,.055)*powderBank + vec3(.030,.055,.073)*seam;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor,.73,powderBank*.82);
        roughnessFactor = mix(roughnessFactor,.30,glaze*.88);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (glaze > .0) {
          float glancing = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
          totalEmissiveRadiance += vec3(.044,.083,.103)*glancing*glancing*glaze;
        }`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (atlasIceStrength > 0.0) {
          // Limit only the strongest environment reflection. Keep direct
          // light, diffuse shading and the original blue ice streaks.
          float iceIblPeak = max(reflectedLight.indirectSpecular.r,
            max(reflectedLight.indirectSpecular.g,reflectedLight.indirectSpecular.b));
          float iceIblBloom = smoothstep(.10,.38,iceIblPeak);
          reflectedLight.indirectSpecular *= 1.0 - .56*iceIblBloom*atlasIceStrength;
        }`);
  };
  return strength;
}

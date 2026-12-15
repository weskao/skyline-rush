import type { MeshStandardMaterial } from 'three';

/** Matte red limewash and the shade cast by the existing eave on the approach side. */
export function shadeTaipeiGateUpperRed(material: MeshStandardMaterial) {
  const strength = { value: 0 };
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '|taipei-gate-upper-red-v1';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.taipeiGateUpperRed = strength;
    shader.vertexShader = 'varying vec3 gateUpperSide;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
        bool side = normal.x > .999 && abs(position.x-18.5)<.005;
        gateUpperSide = vec3(position.yz, side ? 1. : 0.);
      `);
    shader.fragmentShader = 'varying vec3 gateUpperSide;\nuniform float taipeiGateUpperRed;\n'
      + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (taipeiGateUpperRed > 0. && gateUpperSide.z > .999) {
          vec2 wall = gateUpperSide.xy;
          float gateEave = smoothstep(29.1, 34.5, wall.x);
          float mineral = sin(.52 * wall.y + .45 * sin(.83 * wall.x)) * cos(.94 * wall.x + .19 * wall.y);
          float wash = sin(.73 * wall.x + .32 * sin(.39 * wall.y));
          diffuseColor.rgb *= mix(vec3(1.), vec3(1.015,.965,.936) *
            (1. - .235 * gateEave + .09 * mineral + .045 * wash), taipeiGateUpperRed);
        }
      `);
  };
  return strength;
}

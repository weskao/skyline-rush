import type { MeshStandardMaterial } from 'three';

/** Read the original stone base and muted timber divisions on the existing approach walls. */
export function shadeTaipeiTempleWing(material: MeshStandardMaterial) {
  const stockCompile=material.onBeforeCompile, stockKey=material.customProgramCacheKey;
  const strength={value:0,setEnabled};
  let armed=false;
  const compile: MeshStandardMaterial['onBeforeCompile']=shader=>{
    shader.uniforms.atlasTaipeiTempleWing=strength;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 taipeiTempleWing;')
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        // Merged sanctuary and side-return use the same local face plane and colour.
        float isWing = (1.0 - step(0.005, abs(position.x + 19.0))) * step(0.999, -normal.x);
        taipeiTempleWing = vec3(position.yz, isWing);
      `);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 taipeiTempleWing; uniform float atlasTaipeiTempleWing;')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if (atlasTaipeiTempleWing > 0.0 && taipeiTempleWing.z > 0.995) {
          float y = taipeiTempleWing.x;
          float z = taipeiTempleWing.y;
          float plinth = 1.0 - smoothstep(3.0, 4.45, y);
          float lowerTrim = smoothstep(4.10, 4.35, y) * (1.0 - smoothstep(4.70, 4.95, y));
          float seamDistance = abs(fract((z + 0.80) / 5.4) - 0.5) * 5.4;
          float timberReturn = (1.0 - smoothstep(0.20, 0.51, seamDistance))
            * smoothstep(4.6, 6.6, y) * (1.0 - smoothstep(16.9, 19.4, y));
          float treatment = atlasTaipeiTempleWing * max(plinth * 0.64, max(lowerTrim * 0.32, timberReturn * 0.29));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.092, 0.061, 0.043), treatment);
        }
      `);
  };
  const detailedKey=()=> 'taipei-temple-wing-v1';
  function setEnabled(enabled: boolean): void {
    strength.value=enabled?1:0;
    if(enabled===armed)return;
    armed=enabled;
    material.onBeforeCompile=enabled?compile:stockCompile;
    material.customProgramCacheKey=enabled?detailedKey:stockKey;
    material.needsUpdate=true;
  }
  return strength;
}

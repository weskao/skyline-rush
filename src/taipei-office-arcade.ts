import type { MeshStandardMaterial } from 'three';

/** A static warm bounce on the eight existing street-facing arcade recesses. */
export function shadeTaipeiOfficeArcade(material:MeshStandardMaterial) {
  const strength={value:0};
  const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'|taipei-office-arcade-v1';
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.taipeiOfficeArcade=strength;
    shader.vertexShader='varying vec3 vTaipeiOfficeArcade;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float wing = abs(position.x);
        // Authored panel fronts: box center z=3.47, depth=.22, y=2.96, height=4.15.
        // Test once per vertex; the nearby central door and the roof flag are elsewhere.
        bool recess = normal.z > .999 && abs(position.z - 3.58) < .005
          && wing >= 13.49 && wing <= 46.51 && position.y >= .884 && position.y <= 5.036;
        vTaipeiOfficeArcade = recess
          ? vec3((mod(wing,10.)-5.)/1.5, (position.y-3.2)/2.22, 1.) : vec3(0.);
      `);
    shader.fragmentShader='varying vec3 vTaipeiOfficeArcade;\nuniform float taipeiOfficeArcade;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        if (taipeiOfficeArcade > 0. && vTaipeiOfficeArcade.z > .999) {
          float wash = 1. - smoothstep(.18, 1., length(vTaipeiOfficeArcade.xy));
          totalEmissiveRadiance += taipeiOfficeArcade * wash * vec3(.205,.076,.018);
        }
      `);
  };
  return strength;
}

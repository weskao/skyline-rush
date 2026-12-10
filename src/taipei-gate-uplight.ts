import type { MeshStandardMaterial } from 'three';

/** Restrained painted light on the two street-facing stone feet, not on the arch opening. */
export function createTaipeiGateUplight(stone:MeshStandardMaterial,mortar:MeshStandardMaterial) {
  const strength={value:0};
  for(const material of [stone,mortar]){
    const original=material.onBeforeCompile;
    const key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'|taipei-gate-wash-v1';
    material.onBeforeCompile=function(shader,renderer){
      original.call(this,shader,renderer);
      shader.uniforms.taipeiUplight=strength;
      shader.vertexShader='varying vec3 vTaipeiGateLocal;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n vTaipeiGateLocal = position;');
      shader.fragmentShader='varying vec3 vTaipeiGateLocal;\nuniform float taipeiUplight;\n'+shader.fragmentShader
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          if(taipeiUplight > 0.){
            vec3 g=vTaipeiGateLocal;
            vec2 spread=vec2((abs(g.x)-15.3)/4.8,(g.y-1.05)/6.1);
            float beam=(1.-smoothstep(.13,1.,length(spread))) * smoothstep(7.23,7.50,g.z);
            totalEmissiveRadiance += taipeiUplight*beam*vec3(.98,.32,.065);
          }
        `);
    };
  }
  return (enabled:boolean)=>{strength.value=enabled ? .32 : 0;};
}

import type { MeshStandardMaterial } from 'three';

/** Restrained painted light on the two street-facing stone feet and a texture-free clay finish on the existing roof. */
export function createTaipeiGateUplight(stone:MeshStandardMaterial,mortar:MeshStandardMaterial,roof:MeshStandardMaterial) {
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
  const roofDetail={value:0}, beforeCompile=roof.onBeforeCompile, roofKey=roof.customProgramCacheKey();
  roof.customProgramCacheKey=()=>roofKey+'|taipei-gate-terracotta-v1';
  roof.onBeforeCompile=function(shader,renderer){
    beforeCompile.call(this,shader,renderer);
    shader.uniforms.taipeiGateRoofDetail=roofDetail;
    shader.vertexShader='varying vec2 vTaipeiGateTileUV;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vTaipeiGateTileUV = uv;');
    shader.fragmentShader='varying vec2 vTaipeiGateTileUV;\nuniform float taipeiGateRoofDetail;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 tileGrid=vTaipeiGateTileUV*vec2(21.,11.);
        vec2 filterWidth=max(vec2(.025),fwidth(tileGrid));
        if(taipeiGateRoofDetail>.0){
          vec2 tileFilter=1.-smoothstep(vec2(.25),vec2(.95),filterWidth);
          vec2 cell=abs(fract(tileGrid)-.5);
          float gutter=smoothstep(.28,.28+filterWidth.x,cell.x)*tileFilter.x;
          float course=smoothstep(.39,.39+filterWidth.y,cell.y)*tileFilter.y;
          float kilnVariation=.5+.5*sin(2.06*floor(tileGrid.x)+1.88*floor(tileGrid.y));
          vec3 terracotta=vec3(1.14,1.03,.91)*
            (1.0-.35*gutter-.21*course+.13*kilnVariation*min(tileFilter.x,tileFilter.y));
          diffuseColor.rgb *= mix(vec3(1.),terracotta,taipeiGateRoofDetail);
        }
      `);
  };
  return (enabled:boolean)=>{strength.value=enabled ? .32 : 0; roofDetail.value=enabled ? 1 : 0;};
}

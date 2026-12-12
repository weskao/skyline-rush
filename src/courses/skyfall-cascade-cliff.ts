import type { MeshStandardMaterial } from 'three';

/** Reveal weathered cliff layers in the existing three waterfall rock lips. */
export function addSkyfallCascadeCliff(material:MeshStandardMaterial):void{
  material.customProgramCacheKey=()=> 'skyfall-cascade-cliff-v1';
  material.onBeforeCompile=shader=>{
    const varying='varying vec3 atlasSkyfallRockBedding;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 lipPoint=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        lipPoint=instanceMatrix*lipPoint;
      #endif
      atlasSkyfallRockBedding=vec3(lipPoint.x,position.y,lipPoint.z);`);
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 lip=atlasSkyfallRockBedding;
      float wrinkle=sin(dot(lip.xz,vec2(.17,.13)));
      float fractured=sin(dot(lip.xz,vec2(.39,-.24))+wrinkle*.9);
      float height=lip.y*6.8 + .15*wrinkle + .16*fractured;
      float cut=abs(fract(height+.5)-.5);
      float footprint=fwidth(height);
      float edge=(1.-smoothstep(.029,.093+footprint,cut))*(1.-smoothstep(.14,.55,footprint));
      edge*=smoothstep(-.30,.80,fractured);
      float brokenSlope=sin(dot(lip.xz,vec2(.27,.43))+lip.y*7.);
      float shale=smoothstep(-.14,.68,.48*wrinkle+.52*brokenSlope);
      float moss=smoothstep(.26,.46,lip.y)*smoothstep(-.25,.61,fractured);
      diffuseColor.rgb*=1.-.22*edge-.14*shale;
      diffuseColor.rgb+=vec3(.075,.058,.031)*shale;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.33,.09),moss*.55);
    `);
  };
}

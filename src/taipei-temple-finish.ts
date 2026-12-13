import { Float32BufferAttribute, type BufferGeometry, type MeshStandardMaterial } from 'three';

/** Local coordinates for the two existing swept roofs. No new textures. */
export function taipeiTempleRoofUv(g:BufferGeometry){
  const p=g.getAttribute('position'), uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){
    uv[i*2]=p.getX(i)*.5+.5;
    uv[i*2+1]=p.getZ(i)*.5+.5;
  }
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  return g;
}

export function taipeiTemplePaperUv(g:BufferGeometry){
  const uv=g.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)+2);
  return g;
}

export function finishTaipeiTemple(roof:MeshStandardMaterial, pillarsAndLanterns:MeshStandardMaterial){
  roof.color.set('#9c4d36');
  roof.customProgramCacheKey=()=> 'taipei-temple-ceramic-v1';
  roof.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec2 templeTileUv;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntempleTileUv = uv;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec2 templeTileUv;')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 grid = templeTileUv * vec2(26.0, 12.0);
        vec2 widthAA = clamp(fwidth(grid), vec2(0.02), vec2(0.40));
        vec2 edge = abs(fract(grid) - 0.5);
        vec2 grout = smoothstep(vec2(0.31, 0.43), vec2(0.31, 0.43) + widthAA, edge);
        diffuseColor.rgb *= 1.09 - max(grout.x * 0.27, grout.y * 0.15);
        float rimDistance = min(min(templeTileUv.x, 1.0-templeTileUv.x),
          min(templeTileUv.y, 1.0-templeTileUv.y));
        float trim = 1.0-smoothstep(0.014, 0.033, rimDistance);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.034,0.108,0.093), trim);
      `);
  };
  const time={value:0};
  pillarsAndLanterns.customProgramCacheKey=()=> 'taipei-temple-paper-v1';
  pillarsAndLanterns.onBeforeCompile=shader=>{
    shader.uniforms.templeLanternTime=time;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec2 templePaperUv;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntemplePaperUv = uv;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec2 templePaperUv;\nuniform float templeLanternTime;')
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if (templePaperUv.y >= 2.0) {
          float u = templePaperUv.y - 2.0;
          float paper = smoothstep(0.04,0.26,u) * (1.0-smoothstep(0.73,0.95,u));
          float ribs = 0.93 + 0.07 * cos(templePaperUv.x * 50.26548);
          float glow = 0.94 + 0.06 * sin(templeLanternTime * 1.55);
          totalEmissiveRadiance += vec3(0.65,0.19,0.025) * (0.2 + 0.8 * paper) * ribs * glow;
        }
      `);
  };
  return time;
}

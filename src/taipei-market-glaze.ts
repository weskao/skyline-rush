import { Vector2, type MeshStandardMaterial } from 'three';
import { ROAD_UV_METRES } from './geometry.ts';
import type { VfxQuality } from './vfx-settings.ts';

// The existing paper lanterns cast short, low-contrast amber patches at the
// outer kerb. Do not tint lane paint, add scene lights or reflect the scene.
export function createTaipeiMarketGlaze(material: MeshStandardMaterial) {
  const phase={value:new Vector2()}, original=material.onBeforeCompile;
  const baseKey=material.customProgramCacheKey.call(material);
  material.customProgramCacheKey=()=>baseKey+'|taipei-market-glaze-v1';
  material.onBeforeCompile=function(shader,renderer) {
    original.call(this,shader,renderer);
    shader.uniforms.taipeiMarketGlaze=phase;
    shader.vertexShader='varying vec2 vTaipeiMarketUV;\n'+shader.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\nvTaipeiMarketUV = uv;');
    shader.fragmentShader='varying vec2 vTaipeiMarketUV;\nuniform vec2 taipeiMarketGlaze;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if (taipeiMarketGlaze.y > .5) {
          float station = vTaipeiMarketUV.y * ${ROAD_UV_METRES.toFixed(1)} + taipeiMarketGlaze.x;
          float offset = vTaipeiMarketUV.x-.5;
          float footprint = smoothstep(.31,.50,abs(offset));
          float aa = fwidth(station);
          if (footprint > .0 && station > 5005. && station < 5530.) {
            vec4 lampsA = offset < .0 ? vec4(5136.,5150.,5176.,5349.) : vec4(5021.,5118.,5233.,5293.);
            vec2 lampsB = offset < .0 ? vec2(5384.,5506.) : vec2(5357.,5495.);
            vec4 a = abs(station-lampsA);
            vec2 b = abs(station-lampsB);
            float closest = min(min(min(a.x,a.y),min(a.z,a.w)),min(b.x,b.y));
            float stain = 1.-smoothstep(2.5,14.+min(aa,2.),closest);
            float edgeGrain = .90+.10*sin(station*.42+vTaipeiMarketUV.x*79.);
            float warmth = stain*footprint*edgeGrain*(1.-smoothstep(1.5,4.8,aa));
            totalEmissiveRadiance += vec3(.103,.043,.012)*warmth;
          }
        }
      `);
  };
  return (id:string,preset:string,quality:VfxQuality,endless:boolean,start:number):void=>{
    const active=id==='taipei'&&preset==='track'&&quality!=='low'&&!endless&&
      Number.isFinite(start) && start<5530 && start+1656>=5005;
    phase.value.set(active?Math.floor(start/ROAD_UV_METRES)*ROAD_UV_METRES:0,active?1:0);
  };
}

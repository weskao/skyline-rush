import { MathUtils, type MeshStandardMaterial } from 'three';
import type { VfxQuality } from '../vfx-settings.ts';

const smooth=MathUtils.smoothstep;

/** Blend in the low-contrast side of the crest without altering the existing left shale mask. */
export function duneWindSandMask(span:number,outside:number,across:number){
  return span*smooth(across,28,51)*smooth(outside,24,44)*(1-smooth(outside,104,127));
}

export function duneWindSandLook(metres:number,quality:VfxQuality){
  if(quality==='low'||!Number.isFinite(metres))return 0;
  return smooth(metres,5340,5570)*(1-smooth(metres,6835,7190))*(quality==='high'?1:.68);
}

/** Extend the existing opaque terrain material. 192 m harmonics keep tile edges continuous.
 *  All the added fragment work is behind a per-frame uniform guard; no scene time is involved.
 */
export function applyDuneWindSand(material:MeshStandardMaterial,strength:{value:number}){
  const previous=material.onBeforeCompile;
  material.customProgramCacheKey=()=> 'dune-opaque-terrain-strata-wind-sand';
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer);
    shader.uniforms.atlasDuneWindSand=strength;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float duneCrestWindSand; varying float vDuneWindSand;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvDuneWindSand=duneCrestWindSand;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying float vDuneWindSand; uniform float atlasDuneWindSand;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(atlasDuneWindSand > 0.) {
          vec2 dunePlane=vDuneBasinPos.xz*.03272492347;
          float bow=.68*sin(3.*dunePlane.y+dunePlane.x)+.31*sin(2.*dunePlane.x-dunePlane.y);
          float windSandPhase=13.*dunePlane.x+5.*dunePlane.y+bow;
          float edgeFade=1.-smoothstep(.35,1.52,fwidth(windSandPhase));
          if(vDuneWindSand>.001) {
            float slip=smoothstep(.30,.96,sin(windSandPhase));
            float slope=.52+.48*smoothstep(.006,.12,1.-clamp(vDuneUpright,0.,1.));
            float lee=vDuneWindSand*atlasDuneWindSand*edgeFade*slope;
            diffuseColor.rgb*=mix(vec3(1.),vec3(.94,.86,.76),lee*slip);
            diffuseColor.rgb+=vec3(.036,.024,.013)*lee*(1.-slip);
          }
        }`);
  };
}

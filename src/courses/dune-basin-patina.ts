import { MathUtils, type MeshStandardMaterial } from 'three';
import type { VfxQuality } from '../vfx-settings.ts';
import { DUNE_CREST_SHALE } from './dune-crest-shale.ts';
import { DUNE_DESCENT_STRATA } from './dune-descent-strata.ts';

export function duneBasinRockLook(metres: number, quality: VfxQuality): number {
  if (quality==='low'||!Number.isFinite(metres)) return 0;
  return MathUtils.smoothstep(metres,9900,10350)*(quality==='high' ? .88 : .55);
}

/** Use the stock opaque ground pass. Whole tile periods leave edges contiguous
 * and local coordinates exclude the road's floating origin. */
export function applyDuneBasinPatina(material: MeshStandardMaterial, strength: {value:number}, crest: {value:number}, descent: {value:number}) {
  material.customProgramCacheKey=()=> 'dune-opaque-terrain-strata';
  material.onBeforeCompile=shader=>{
    shader.uniforms.atlasDuneBasinRock=strength;
    shader.uniforms.atlasDuneCrest=crest;
    shader.uniforms.atlasDuneDescent=descent;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vDuneBasinPos; varying float vDuneUpright;'+'\nattribute float duneCrestShale,duneDescentStrata; varying float vDuneCrestShale,vDuneDescentStrata;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvDuneBasinPos=position; vDuneUpright=normal.y;'+' vDuneCrestShale=duneCrestShale; vDuneDescentStrata=duneDescentStrata;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 vDuneBasinPos; varying float vDuneUpright; uniform float atlasDuneBasinRock;'+'\nvarying float vDuneCrestShale,vDuneDescentStrata; uniform float atlasDuneCrest,atlasDuneDescent;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(atlasDuneBasinRock > 0.) {
          vec3 p=vDuneBasinPos;
          vec2 plane=p.xz*.03272492347; // 2π per existing 192 m terrain tile
          float slopeMask=smoothstep(.12,.44,1.-clamp(vDuneUpright,0.,1.));
          float bakedMineral=0.;
          #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
            bakedMineral=smoothstep(.025,.16,max(vColor.r-vColor.g, vColor.b-1.));
          #endif
          float phase=p.y*.51+1.17*sin(plane.x*3.+plane.y*2.)+.52*cos(plane.x*5.-plane.y*4.);
          float rockDetail=atlasDuneBasinRock*slopeMask*bakedMineral;
          float opticalFade=1.-smoothstep(.55,2.8,fwidth(phase));
          float ledge=sin(phase);
          float quartz=smoothstep(.54,.93,ledge);
          float oxide=(.58-.40*ledge)*opticalFade;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.69,.46,.49),rockDetail*oxide*.74);
          diffuseColor.rgb+=rockDetail*quartz*opticalFade*vec3(.079,.058,.042);
        }
        ${DUNE_CREST_SHALE}
        ${DUNE_DESCENT_STRATA}`);
  };
}

import { coastalBayRise } from './coastal-sheltered-bay.ts';
import { coastalHeadlandRise } from './coastal-windward-headland.ts';
import { COASTAL_OUTER_BANK } from './coastal-waterline.ts';

// Valley openings: the hillside on one side sinks to a meadow so the hero
// peak (WORLD_THEMES alpine mountain, 6060 m left) is not hidden behind the
// valley wall. 0..1 with 90 m ramps; continuous in distance, so no seams.
// Existing fence and scree placement has its own transition, independent of the far bank's vista.
export const ALPINE_CHUTE_SCENERY_SWITCH = 6260;
export const TERRAIN_VISTAS = Object.freeze({
  alpine: [{ from: 5350, to: 6430, side: -1 }, { from: 8430, to: 10200, side: 1 }],
  coastal: [{ from: 1340, to: 1700, side: -1 }],
});
const COASTAL_LIGHTHOUSE_CUT = [0,0,3.7,8.5];
// Keep develop's simpler seated cape for finite Low. The detailed bank has a different
// fitted terrace in the native atlas, and remains identical to its authoring export.
export const COASTAL_LOW_LIGHTHOUSE_OFFSET = 68;
const COASTAL_LOW_VISTA = {from:1200,to:1800}, COASTAL_LOW_PLATFORM={from:1450,to:1810};
const COASTAL_LOW_DUNES=[-1,-2,-4,-7];
// Lower the flat cape enough to open the view, keeping an even keeper-house foundation.
const COASTAL_LOW_CAPE_HEIGHT=2;
function vistaBlend(vista,distance) {
  return Math.max(0,Math.min(1,(distance-vista.from)/90,(vista.to-distance)/90));
}
function vistaOpening(trackId,distance,side) {
  let open=0;
  for(const v of TERRAIN_VISTAS[trackId]||[])if(v.side===side)
    open=Math.max(open,vistaBlend(v,distance));
  return open;
}
// Natural terrain altitude under each prop. The placement function shares
// the exact same deterministic profile as the cliff mesh, so forest plants
// grow ON the hillside instead of being hidden underneath it.
export function terrainHeight(trackId,distance,side,lateral,lowCape=false) {
  if(!['alpine','coastal'].includes(trackId))return 0;
  const noise=Math.sin(distance*.023+side*1.71)*.55+
    Math.cos(distance*.049+side*.8)*.24+
    Math.sin(distance*.011+3.1)*.21;
  const xs=trackId==='alpine'?[16,23,39,72]:[15,25,48,COASTAL_OUTER_BANK];
  const simpleCoast=trackId==='coastal'&&lowCape&&side<0;
  const open=simpleCoast?vistaBlend(COASTAL_LOW_VISTA,distance):vistaOpening(trackId,distance,side);
  const platform=simpleCoast?vistaBlend(COASTAL_LOW_PLATFORM,distance):0, valley=[-1,-3,-10,-26];
  const ys=trackId==='alpine'
    ?[-1,4+noise*2.2,22+noise*7,65+noise*16].map((h,i)=>h+(valley[i]-h)*open)
    :(side===1?[-3,-7,-18,-22]:[-1,2,8,18])
      .map((h,i)=>{
        const base=h+noise*[.2,.8,2.8,4.5][i]+coastalHeadlandRise(distance,side,i)+coastalBayRise(distance,side,i);
        if(!simpleCoast)return base-COASTAL_LIGHTHOUSE_CUT[i]*open;
        const dune=base+(COASTAL_LOW_DUNES[i]-base)*open;
        return i<2?dune:dune+(COASTAL_LOW_CAPE_HEIGHT-dune)*platform;
      });
  for(let i=0;i<xs.length-1;i++){
    if(lateral<=xs[i+1]){
      const t=Math.max(0,Math.min(1,(lateral-xs[i])/(xs[i+1]-xs[i])));
      return ys[i]*(1-t)+ys[i+1]*t;
    }
  }
  return ys.at(-1);
}

export const ROAD_CHARACTER = Object.freeze({
  taipei: { markings:'urban', shoulder:'#777e7a', lane:'#c6c3b3', edge:'#969c95', pavement:'#373e41', roughness:0.93, metalness:0.02 },
  tokyo: { markings:'expressway', shoulder:'#49566c', lane:'#a5abb6', edge:'#727e96', pavement:'#202b3b', roughness:0.86, metalness:0.045 },
  alpine: { markings:'mountain', shoulder:'#5e655a', lane:'#bdb99d', edge:'#e1d8a9', pavement:'#414640', roughness:0.97, metalness:0.01 },
  coastal: { markings:'coastal', shoulder:'#a3977a', lane:'#bdb0a0', edge:'#bdd1c8', pavement:'#454b49', roughness:0.9, metalness:0.018 },
  cosmic: { markings:'orbital', shoulder:'#35415f', lane:'#a8b3cc', edge:'#68889b', pavement:'#22293c', roughness:0.88, metalness:0.055 },
});

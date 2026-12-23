import type { InstancedMesh, MeshStandardMaterial } from 'three';
import { CANYON_GAP } from './track-profile-road.ts';
import { CANYON_BRIDGE_SPAN_METRES } from './canyon-bridge-scenery.ts';

type GapRange = { readonly type: string; readonly from: number; readonly to: number };
type Point = (station:number,lateral:number,height:number,origin:number) => [number,number,number];
type Put = (mesh: InstancedMesh,index:number,x:number,y:number,z:number,width:number,height:number,depth:number,yaw:number)=>void;
export const CLASSIC_BEACON_SPACING_M = 60;
// The Canyon descent cut leaves these piers in the open, beside sandstone.
const CITY_PIER='#657481', CANYON_PIER='#8f7460';
const CULLED: [number,number,number]=[0,-1000,0];
const overlapsGap=(sections: readonly GapRange[],s:number,reach:number)=>{
  for(const section of sections){
    if(section.type==='gap' && s+reach>section.from && s-reach<section.to)return true;
  }
  return false;
};

export function updateClassicRoadFurniture(pillars:InstancedMesh,poles:InstancedMesh,lamps:InstancedMesh,
  id:string,sections:readonly GapRange[],distance:number,point:Point,heading:((s:number)=>number)|undefined,put:Put,showLamps=true,referenceDelineators=false){
  for(let i=0;i<40;i++){
    const d=Math.floor(distance/36)*36+(i-2)*36;
    const replaced=id==='canyon' && d+1>CANYON_GAP.from-CANYON_BRIDGE_SPAN_METRES && d-1<CANYON_GAP.to+CANYON_BRIDGE_SPAN_METRES;
    const hidden=replaced || overlapsGap(sections,d,1);
    put(pillars,i,...(hidden?CULLED:point(d,0,-3.4,distance)),16,6.5,2,-(heading?.(d)??0));
  }
  pillars.instanceMatrix.needsUpdate=true;
  (pillars.material as MeshStandardMaterial).color.set(id==='canyon' && !showLamps ? CANYON_PIER : CITY_PIER);
  if(!showLamps)return;
  const snowDelineators=id==='aurora' && referenceDelineators;
  for(let i=0;i<24;i++){
    const bay=Math.floor(distance/CLASSIC_BEACON_SPACING_M)+i-1, d=bay*CLASSIC_BEACON_SPACING_M;
    const side=bay%2?1:-1, yaw=-(heading?.(d)??0);
    const hidden=overlapsGap(sections,d,.25);
    if(snowDelineators){
      const lateral=side*12.7;
      put(poles,i*2,...(hidden?CULLED:point(d,lateral,.65,distance)),.14,1.3,.14,yaw);
      put(poles,i*2+1,...(hidden?CULLED:point(d,lateral,1.10,distance)),.19,.31,.18,yaw);
      put(lamps,i,...(hidden?CULLED:point(d,lateral,1.22,distance)),.22,.11,.22,yaw);
    }else{
      put(poles,i*2,...(hidden?CULLED:point(d,side*12.7,6.5,distance)),.14,13,.14,yaw);
      put(poles,i*2+1,...(hidden?CULLED:point(d,side*10.9,12.9,distance)),3.7,.14,.18,yaw);
      put(lamps,i,...(hidden?CULLED:point(d,side*9.4,12.8,distance)),.85,.06,.4,yaw);
    }
  }
  poles.instanceMatrix.needsUpdate=lamps.instanceMatrix.needsUpdate=true;
}

import { Color } from 'three';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

/** This one foreground fig replaces, rather than adds to, the canonical forest batch. */
export const MONSOON_ENTRY_FIG={from:480,to:720,station:552,lateral:25,slot:11} as const;
export function isMonsoonEntryFigChunk(from:number,to:number):boolean {
  return from===MONSOON_ENTRY_FIG.from && to===MONSOON_ENTRY_FIG.to;
}

const bark=[new Color('#3c382e'),new Color('#625747'),new Color('#4f4c38')];
const rootSpurs=[
  [-.98,-.2,9.5,7.2], [-.62,.78,9.7,6.3], [.29,1,8.4,5.9],
  [.92,-.25,9.1,6.7], [-.51,-.86,8.7,6.4],
] as const;

/** Five grounded root webs share the opaque terrain draw; no texture, tree draw,
 * collision primitive or root crosses into the maintained road shoulder. */
export function appendMonsoonEntryFigRoots(from:number,to:number,side:-1|1,
  p:number[],c:number[],f:number[],bankTint:Color) {
  if(side!==1 || !isMonsoonEntryFigChunk(from,to))return;
  const {station,lateral,slot}=MONSOON_ENTRY_FIG;
  const firstVertex=p.length/3, firstFace=f.length/3;
  for(const [across,along,length,height] of rootSpurs){
    const n=p.length/3;
    for(const [distance,width,lift] of [[1.1,1.28,height],[length*.53,1.46,height*.27],[length,.28,.25]]){
      const u=lateral+across*distance, s=station+along*distance;
      for(const [delta,y,color] of [[-width,-.54,bark[0]!],[0,lift,bark[1]!],[width,-.54,bark[2]!]] as const){
        const d=u+along*delta, at=s-across*delta;
        const {point,right}=sampleMonsoonRoute('ground',at);
        p.push(point[0]+right[0]*d,monsoonTerrainHeight(at,d)+y,point[2]+right[2]*d);
        c.push(color.r/bankTint.r,color.g/bankTint.g,color.b/bankTint.b);
      }
    }
    for(const off of [0,3]) for(const side of [0,1]){
      const a=n+off+side, b=a+3;
      f.push(a,a+1,b,a+1,b+1,b);
    }
  }
  return {station,lateral,slot,firstVertex,vertices:p.length/3-firstVertex,firstFace,faces:f.length/3-firstFace};
}

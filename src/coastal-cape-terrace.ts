import { MathUtils } from 'three';
import { trackFrame } from './track-paths.ts';
import { WORLD_THEMES } from './world-tour-themes.js';

const FIRST=1440, LAST=1800;
// Shared by the runtime landmark mount and the terrain beneath its real footprint.
export const COASTAL_CAPE_LIFT=10.5;
const LIGHTHOUSE=WORLD_THEMES.coastal.landmarks.find(({kind})=>kind==='lighthouse')!;
const anchor=trackFrame('coastal',LIGHTHOUSE.at,true);
const floor=anchor.point.y+(COASTAL_CAPE_LIFT-.85*LIGHTHOUSE.scale)*anchor.up[1];
const [ux,uy,uz]=anchor.up;
const rootX=anchor.point.x-LIGHTHOUSE.offset*anchor.right[0]+ux*COASTAL_CAPE_LIFT;
const rootZ=anchor.point.z-LIGHTHOUSE.offset*anchor.right[2]+uz*COASTAL_CAPE_LIFT;

interface CapeBank { points:number[]; indices:number[]; colors:number[] }
export function coastalCapeTerrace(start:number,end:number,rows:number,
  positions:ArrayLike<number>, tints:ArrayLike<number>):CapeBank {
  const points:number[]=[], indices:number[]=[], colors:number[]=[];
  if(start<FIRST||end>LAST)return {points,indices,colors};
  for(let row=0;row<rows;row++){
    const s=MathUtils.lerp(start,end,row/(rows-1)), source=(row*4+3)*3;
    const px=positions[source]!, py=positions[source+1]!, pz=positions[source+2]!;
    const [rx,,rz]=trackFrame('coastal',s,true).right;
    const weight=MathUtils.smoothstep(Math.min(s-FIRST,LAST-s),0,78);
    const relief=1.85*Math.sin(s*.13)+1.25*Math.sin(s*.052+1.4);
    const reach=[-18,-8,35,49+relief];
    for(const [ring,width] of reach.entries()){
      const left=ring===0?(-width*weight)/44:0;
      const x=ring===0?MathUtils.lerp(px,positions[source-3]!,left):px-rx*width*weight;
      const z=ring===0?MathUtils.lerp(pz,positions[source-1]!,left):pz-rz*width*weight;
      const deckHeight=floor-(ux*(x-rootX)+uz*(z-rootZ))/uy;
      const y=ring===0?MathUtils.lerp(py,positions[source-2]!,left)
        :MathUtils.lerp(py,deckHeight+(ring<3?.79:-10.5+relief),weight);
      points.push(x,y,z);
      const rgb=ring===1?[1.18,1.03,.81]:ring===2?[1.06,.92,.67]:[.75,.59,.42];
      for(let c=0;c<3;c++)
        colors.push(ring===0?MathUtils.lerp(tints[source+c]!,tints[source+c-3]!,left):MathUtils.lerp(tints[source+c]!,
          tints[row*12+c]!*rgb[c]!,weight));
      if(row===0||ring===0)continue;
      const a=(row-1)*4+ring-1,b=a+4;
      if(row>1||start!==FIRST)indices.push(a,a+1,b);
      if(row<rows-1||end!==LAST)indices.push(a+1,b+1,b);
    }
  }
  return {points,indices,colors};
}

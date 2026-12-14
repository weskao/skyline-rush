import { Color } from 'three';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

const STATION = 5368;
const tones = ['#505849','#69715f','#7b826d','#7a836c','#8a917c'].map(hex=>new Color(hex));
export const hasMonsoonCourtyardStair = (from:number,to:number) => from<=STATION && STATION<to;

type Corner = [number,number,number];

/** A broken stair and entrance frame on the bank opposite the guardian. */
export function appendMonsoonCourtyardStair(from:number,to:number,side:-1|1,
  positions:number[],colors:number[],indices:number[],bankTint:Color) {
  if(side!==1 || !hasMonsoonCourtyardStair(from,to))return;
  const firstVertex=positions.length/3, firstFace=indices.length/3;
  const shades=tones.map(({r,g,b})=>new Color(r/bankTint.r,g/bankTint.g,b/bankTint.b));
  const referenceHeight=monsoonTerrainHeight(STATION,21);
  function block(s:number,d:number,w:number,l:number,foot:number,head:number,key:number){
    const bottom:Corner[]=[[-w/2,-l/2,foot],[-w/2,l/2,foot],[w/2,l/2,foot],[w/2,-l/2,foot]];
    const bevel=Math.min(.32,.18+(key%3)*.05), crack=(key%4-.5)*.10;
    const top:Corner[]=[
      [-w/2+bevel,-l/2+bevel,head+crack],[-w/2+bevel,l/2-bevel,head],
      [w/2-bevel,l/2-bevel,head-crack*.4],[w/2-bevel,-l/2+bevel,head],
    ];
    function quad(corners:Corner[],dark:Color,light:Color){
      const start=positions.length/3;
      for(const [i,[x,z,y]] of corners.entries()){
        const f=sampleMonsoonRoute('ground',s+x);
        const lateral=d+z;
        const vertical=y<0?monsoonTerrainHeight(s+x,lateral)+y
          : Math.max(referenceHeight+y,monsoonTerrainHeight(s+x,lateral)+.46);
        positions.push(f.point[0]+f.right[0]*lateral,vertical,f.point[2]+f.right[2]*lateral);
        (i<2?dark:light).toArray(colors,colors.length);
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
    }
    for(let i=0;i<4;i++){const j=(i+1)%4;quad([bottom[i]!,bottom[j]!,top[j]!,top[i]!],shades[0]!,shades[1+key%2]!);}
    quad(top,shades[3]!,shades[4]!);
  }
  for(let step=0;step<7;step++){
    const offset=20+2.43*step, rise=.75+.91*step;
    for(let stone=-1;stone<=1;stone++){
      if((step===1&&stone===1)||(step===4&&stone===-1))continue;
      const width=10.8-step*.56;
      const s=STATION+stone*(width+.17)+Math.sin(step*.75)*.62;
      block(s,offset,width,2.58,-1.18,rise-(stone===0?0:step*.10),step*3+stone+1);
    }
  }
  const treadCount=(positions.length/3-firstVertex)/20;
  for(const side of [-1,1]){
    const s=STATION+side*8.2;
    block(s,38.2,3.9,3.6,-1.15,8.1,2);
    block(s+.19,38.36,3.06,3.05,7.85,12.6+side*.50,3);
    block(s-.16,38.45,4,3.4,12.05,14.4+side*.6,1);
  }
  // Half a lintel survives; the gap frames the trees beyond the ruined stair.
  block(STATION-4.4,38.42,9.5,3.1,13.34,15.6,2);
  return {station:STATION,firstVertex,treadCount,vertices:positions.length/3-firstVertex,firstFace,faces:indices.length/3-firstFace};
}

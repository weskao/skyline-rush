import {Color} from 'three';
import {monsoonTerrainHeight,sampleMonsoonRoute} from './monsoon-ruins.ts';

const COLONIES = [
  [500,-1,23.1,1.36], [513,-1,27.2,1.08],
  [534,1,22.8,1.17], [570,1,22.9,1.58], [588,1,26.4,1.28],
  [620,-1,24.3,1.63], [654,-1,22.5,1.20], [702,1,25.6,1.36],
] as const;
const tones=['#31483a','#45663b','#66804b','#385d36','#5e8a4b'].map(value=>new Color(value));

/** Wet understory shares the existing opaque bank. Leaf centres are folded
 * for a readable short canopy without another plant batch near the road. */
export function appendMonsoonEntryUnderstory(from:number,to:number,side:-1|1,
  xyz:number[],rgb:number[],indices:number[],bank:Color) {
  const ranges:{station:number;lateral:number;firstVertex:number;vertices:number;firstFace:number;faces:number}[]=[];
  for(const [station,bankSide,offset,scale] of COLONIES){
    if(station<from||station>=to||bankSide!==side)continue;
    const lateral=offset*side,firstVertex=xyz.length/3,firstFace=indices.length/3;
    const base=monsoonTerrainHeight(station,lateral);
    for(let leaf=0;leaf<5;leaf++){
      const phase=leaf*1.256637+station*.104;
      const span=scale*(1.6+.85*Math.sin(leaf*1.11+station*.083)**2);
      const arc=scale*(.75+.86*Math.cos(leaf*2.41+station*.047)**2);
      const wide=.33+.23*Math.sin(leaf*2.6+station)**2;
      const x=Math.sin(phase),z=Math.cos(phase);
      const n=xyz.length/3;
      function put(length:number,width:number,height:number,color:Color){
        const d=lateral+x*length+z*width;
        const at=station+z*length-x*width;
        const f=sampleMonsoonRoute('ground',at);
        xyz.push(f.point[0]+f.right[0]*d,base+height,f.point[2]+f.right[2]*d);
        rgb.push(color.r/bank.r,color.g/bank.g,color.b/bank.b);
      }
      put(0,0,-.32,tones[0]!);
      put(span*.55,-wide,arc*.79,tones[1]!);
      put(span*.56,0,arc,tones[2]!);
      put(span*.55,wide*.88,arc*.83,tones[3]!);
      put(span,0,arc*.69,tones[4]!);
      indices.push(n,n+1,n+2,n,n+2,n+3,n+1,n+4,n+2,n+2,n+4,n+3);
    }
    ranges.push({station,lateral,firstVertex,vertices:xyz.length/3-firstVertex,
                 firstFace,faces:indices.length/3-firstFace});
  }
  return ranges;
}

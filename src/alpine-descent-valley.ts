import { MathUtils } from 'three';
import { trackFrame } from './track-paths.ts';
import { terrainHeight, TERRAIN_VISTAS } from './world-tour-terrain-profile.js';

const {from,to}=TERRAIN_VISTAS.alpine[1]!;
const DISTANCES=[72,106,146,207,282] as const;
const PROFILE=[0,-8,-15,13,34] as const;
const FOLD=[0,3.1,4.4,11,16] as const;

/** Continue the open right bank into a lower valley, using its existing terrain batch. */
export function appendAlpineDescentValley(positions:number[],indices:number[],colors:number[],
  start:number,end:number,side:number):void {
  if(side!==1||end<=from||start>=to)return;
  const rows=positions.length/12,span=end-start;
  const first=positions.length/3, rings=DISTANCES.length;
  const individual:number[][]=[];
  for(let row=0;row<rows;row++){
    const station=start+span*row/(rows-1);
    const ease=MathUtils.smoothstep(Math.min(station-from,to-station),0,165);
    const f=trackFrame('alpine',station,true), slope=terrainHeight('alpine',station,side,72)??0;
    const fold=.70*Math.sin(station*.017)+.30*Math.sin(station*.039+.14);
    const outer=colors.slice(row*12+9,row*12+12);
    const count=ease>0?rings:1, rowIndices:number[]=[];
    for(let i=0;i<count;i++){
      const lateral=72+(DISTANCES[i]!-72)*ease;
      const rise=slope+ease*(PROFILE[i]!+fold*FOLD[i]!);
      rowIndices.push(positions.length/3);
      positions.push(f.point.x+f.right[0]*lateral+f.up[0]*rise,f.point.y+f.right[1]*lateral+f.up[1]*rise,
        f.point.z+f.right[2]*lateral+f.up[2]*rise);
      const tint=1+ease*([0,-.16,-.12,.17,.46][i]!+fold*.09*(i/(rings-1)));
      colors.push(outer[0]!*tint,outer[1]!*tint,outer[2]!*tint*(1+ease*.07*i));
    }
    individual.push(rowIndices);
  }
  if(positions.length/3===first)return;
  for(let row=1;row<rows;row++){
    const a=individual[row-1]!,b=individual[row]!;
    if(a.length===1&&b.length===1)continue;
    for(let i=0;i<rings-1;i++){
      if(a.length>1)indices.push(a[i]!,a[i+1]!,b[Math.min(i,b.length-1)]!);
      if(b.length>1)indices.push(a[Math.min(i+1,a.length-1)]!,b[i+1]!,b[i]!);
    }
  }
}

/** Drop the visual fallback below the real, editable valley; leave road and terrain untouched. */
export function alpineDeepValleyFloorDrop(distance:number){
  const s=MathUtils.smoothstep;
  const edge=s(distance,8430,8560)*(1-s(distance,10000,10200));
  const farDepth=27*(1-.42*s(distance,9160,9850))+55*(1-s(distance,8700,9100));
  // Keep the visual fallback below the mountain cut through the finish coast-down.
  const finishDepth=3*s(distance,10132,10158)*(1-s(distance,10185,10240));
  return Math.max(edge*farDepth,finishDepth);
}

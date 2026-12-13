import { MathUtils } from 'three';
import { trackFrame } from './track-paths.ts';

const RUNS=[[4920,5160],[5520,5760],[6240,6600]] as const;
export const coastalInlandWallRun=(from:number,to:number)=>RUNS.find(([start,end])=>from>=start&&to<=end);
export const coastalInlandWallTaper=(station:number,run:readonly [number,number])=>
  MathUtils.smoothstep(Math.min(station-run[0],run[1]-station),0,36);
const RINGS=[19.7,20.2,22.3,27.8] as const;
const CONCRETE=[
  [.66,.65,.60], [1.17,1.02,.86], [1.63,1.36,1.07], [.94,.91,.81],
] as const;

/** Inland retaining apron from the seawall reference; the old road and bank stay intact. */
export function coastalInlandWall(from:number,to:number,rows:number,source:ArrayLike<number>){
  const points:number[]=[],indices:number[]=[],colors:number[]=[];
  const run=coastalInlandWallRun(from,to);
  if(!run)return {points,indices,colors};
  const slices=(rows-1)*2, stride=(to-from)/(rows-1);
  for(let line=0;line<=slices;line++){
    const s=from+(to-from)*line/slices, i=Math.min(rows-2,Math.floor(line*.5));
    const t=(s-from-i*stride)/stride;
    const rise=coastalInlandWallTaper(s,run);
    const seam=line%2===0?1:.89;
    for(const [ring,x] of RINGS.entries()){
      const k=x<25?0:1, u=k===0?(x-15)/10:(x-25)/23;
      const a=(i*4+k)*3,b=a+3,c=a+12,d=c+3;
      const sample=(n:number)=>t+u<=1?source[a+n]!*(1-t-u)+source[b+n]!*u+source[c+n]!*t
        :source[d+n]!*(t+u-1)+source[b+n]!*(1-t)+source[c+n]!*(1-u);
      const dy=[-.24,.43,3.24,-.34][ring]!;
      points.push(sample(0),sample(1)+dy*rise,sample(2));
      const stain=.92+.08*Math.sin(s*.048+ring*.33);
      for(const c of CONCRETE[ring]!)colors.push(MathUtils.lerp(1,c*seam*stain,rise));
      if(!line||!ring)continue;
      const j=(line-1)*4+ring-1,k2=j+4;
      indices.push(j,j+1,k2,j+1,k2+1,k2);
    }
  }
  // Two tiny opaque faces per slab joint, stamped onto the visible batter.
  // The centre never lands exactly on a streaming seam.
  for(let row=1;row<slices;row+=2){
    const s=from+(to-from)*row/slices, [rx,,rz]=trackFrame('coastal',s,true).right;
    const offset=points.length/3;
    for(const ring of [1,2])for(const neighbor of [row-1,row+1]){
      const i=(row*4+ring)*3, k=(neighbor*4+ring)*3;
      points.push(MathUtils.lerp(points[i]!,points[k]!,.026)+rx*.032,
        MathUtils.lerp(points[i+1]!,points[k+1]!,.026),
        MathUtils.lerp(points[i+2]!,points[k+2]!,.026)+rz*.032);
      colors.push(.68,.62,.52);
    }
    indices.push(offset,offset+2,offset+1,offset+1,offset+2,offset+3);
  }
  return {points,indices,colors};
}

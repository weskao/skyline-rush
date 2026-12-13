import {Color} from 'three';
import {trackFrame} from './track-paths.ts';
import {terrainHeight} from './world-tour-terrain-profile.js';

const START=8425, END=10226, STEP=52;
// Leave access in front of the existing inland buoy.
const PROP_OPENINGS=new Set([9881]);
const PAINT=[0x807365,0xbcb3a0,0x9e9784,0x99594a,0xc7bca3].map(hex=>new Color(hex));
const RINGS=[[-.67,.19,0],[.12,.18,1],[.64,.16,2],[.67,.16,3],[.83,.154,3],[.85,.145,4],[.99,.114,4]] as const;
const SQUARE=[[-1,-1],[1,-1],[1,1],[-1,1]] as const;

/** Low whitewashed waymarkers on the sheltered bay inland verge. */
export function coastalBayPostGeometry(from:number,to:number){
  const points:number[]=[],col:number[]=[],faces:number[]=[];
  const marks:{s:number;start:number;end:number}[]=[];
  for(let i=Math.max(0,Math.ceil((from-START)/STEP));START+i*STEP<Math.min(END,to);i++){
    if(i%7===5)continue; // leave openings instead of reading like a safety fence
    const s=START+i*STEP;
    if(PROP_OPENINGS.has(s))continue;
    const x=-18.65-0.44*Math.sin((s-START)*.029);
    const ground=terrainHeight('coastal',s,-1,-x);
    if(ground===undefined)continue;
    const start=points.length/3, {point,right,up,forward}=trackFrame('coastal',s,true);
    for(const [height,radius,palette] of RINGS)for(const [side,forwardSign] of SQUARE){
      const lateral=x+side*radius, y=ground+height, along=forwardSign*radius;
      points.push(point.x+right[0]*lateral+up[0]*y+forward[0]*along,
        point.y+right[1]*lateral+up[1]*y+forward[1]*along,
        point.z+right[2]*lateral+up[2]*y+forward[2]*along);
      const c=PAINT[palette]!, shade=side<0?1:.87;
      col.push(c.r*shade,c.g*shade,c.b*shade);
    }
    for(let row=0;row<RINGS.length-1;row++)for(let edge=0;edge<4;edge++){
      const a=start+row*4+edge,b=start+row*4+(edge+1)%4;
      faces.push(a,b,b+4,a,b+4,a+4);
    }
    const cap=start+(RINGS.length-1)*4;
    faces.push(cap,cap+1,cap+2,cap,cap+2,cap+3);
    marks.push({s,start,end:points.length/3});
  }
  return {points,col,faces,marks};
}

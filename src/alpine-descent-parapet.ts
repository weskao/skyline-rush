import { MathUtils } from 'three';
import { trackFrame } from './track-paths.ts';
import { terrainHeight } from './world-tour-terrain-profile.js';

export const ALPINE_DESCENT_PARAPETS = [[8560,8880],[9250,9534],[9820,10158]] as const;
// Sloped cap catches light and leaves the drive-side mortar dark.
const DESCENT_SECTION = [[17.06,-.13],[17.18,2.05],[18.16,1.93],[18.3,-.13]] as const;

const UPHILL_SECTION = [[17.06,-.15],[17.15,1.22],[17.70,.81],[17.81,-.15]] as const;
export const ALPINE_UPHILL_PARAPETS = [[205,438,1],[894,1078,1],[1290,1530,1],[2210,2370,-1]] as const;
const descentWindows=ALPINE_DESCENT_PARAPETS.map(([a,b])=>[a,b,1] as const);
type Section=readonly (readonly [number,number])[];
type Windows=readonly (readonly [number,number,number])[];

function appendParapets(positions:number[],faces:number[],colors:number[],start:number,end:number,
  side:number,low:boolean,windows:Windows,section:Section):void {
  const width = low ? 7 : 5, phase = .72;
  const face=(a:number,b:number,c:number)=>side>0?faces.push(a,b,c):faces.push(a,c,b);
  for(const [lead,tail,bank] of windows){
    if(side!==bank) continue;
    const from = Math.max(lead, start), to = Math.min(tail, end);
    if (from >= to) continue;
    for(let block = Math.floor((from-lead-phase)/width); ; block++){
      const startStone = Math.max(lead, lead + phase + block*width + .08);
      const endStone = Math.min(tail, lead + phase + (block+1)*width - .08);
      if(startStone>=to)break;
      const a = Math.max(from,startStone), b = Math.min(to,endStone);
      if(b-a<.025)continue;
      const first = positions.length/3, tint = 1.02 + .14*Math.sin(block*3.23+lead);
      for(const s of [a,b]){
        const f = trackFrame('alpine',s,true);
        const step = .16 + .84*MathUtils.smoothstep(Math.min(s-lead,tail-s),0,14);
        for(const [j,[x,height]] of section.entries()){
          const up = (terrainHeight('alpine',s,side,x) ?? 0) + (height>0 ? height*step : height);
          positions.push(f.point.x+f.right[0]*side*x+f.up[0]*up,f.point.y+f.right[1]*side*x+f.up[1]*up,
            f.point.z+f.right[2]*side*x+f.up[2]*up);
          const shade=tint*[.83,1.34,1.43,.78][j]!;
          colors.push(shade*1.17,shade*1.10,shade*1.26);
        }
      }
      for(let j=0;j<3;j++){
        const k=first+j;
        face(k,k+4,k+1);face(k+1,k+4,k+5);
      }
      if(a===startStone){face(first,first+1,first+2);face(first,first+2,first+3);}
      if(b===endStone){face(first+4,first+6,first+5);face(first+4,first+7,first+6);}
    }
  }
}

export function appendAlpineDescentParapets(positions:number[],faces:number[],colors:number[],
  start:number,end:number,side:number,low:boolean):void {
  appendParapets(positions,faces,colors,start,end,side,low,descentWindows,DESCENT_SECTION);
}

export function appendAlpineUphillParapets(positions:number[],faces:number[],colors:number[],
  start:number,end:number,side:number,low:boolean):void {
  appendParapets(positions,faces,colors,start,end,side,low,ALPINE_UPHILL_PARAPETS,UPHILL_SECTION);
}

import { MathUtils } from 'three';
import { trackFrame } from './track-paths.ts';
import { terrainHeight } from './world-tour-terrain-profile.js';

export const ALPINE_DESCENT_PARAPETS = [[8560,8880],[9250,9534],[9820,10158]] as const;
// Sloped cap catches light and leaves the drive-side mortar dark.
const SECTION = [[17.06,-.13],[17.18,2.05],[18.16,1.93],[18.3,-.13]] as const;

export function appendAlpineDescentParapets(positions: number[], faces: number[], colors: number[],
  start: number, end: number, side: number, low: boolean): void {
  if (side !== 1) return;
  const width = low ? 7 : 5, phase = .72;
  for (const [lead, tail] of ALPINE_DESCENT_PARAPETS) {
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
        for(const [j,[x,height]] of SECTION.entries()){
          const up = (terrainHeight('alpine',s,side,x) ?? 0) + (height>0 ? height*step : height);
          positions.push(f.point.x+f.right[0]*x+f.up[0]*up,f.point.y+f.right[1]*x+f.up[1]*up,
            f.point.z+f.right[2]*x+f.up[2]*up);
          const shade=tint*[.83,1.34,1.43,.78][j]!;
          colors.push(shade*1.17,shade*1.10,shade*1.26);
        }
      }
      for(let j=0;j<3;j++){
        const k=first+j;
        faces.push(k,k+4,k+1,k+1,k+4,k+5);
      }
      if(a===startStone)faces.push(first,first+1,first+2,first,first+2,first+3);
      if(b===endStone)faces.push(first+4,first+6,first+5,first+4,first+7,first+6);
    }
  }
}

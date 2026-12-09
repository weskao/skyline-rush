import { Color, MathUtils } from 'three';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

export const MONSOON_DRAIN_WINDOWS = [
  [485,1065,-1], [1325,1795,1], [2060,2520,-1],
  [5760,6320,1], [7520,8120,-1], [8540,9000,1],
] as const;

const SECTION = [
  [15.22,-.018,'#4c6050'],[15.45,.38,'#677761'],[15.94,.11,'#2c3933'],
  [16.24,.10,'#34443d'],[16.54,.40,'#526b50'],[16.82,-.05,'#435642'],
] as const;
const tint = SECTION.map(([,,hex]) => new Color(hex));

/** An inset wet channel on the original terrain mesh, entirely outside the road. */
export function appendMonsoonVergeDrain(from:number,to:number,side:-1|1,
  xyz:number[],rgb:number[],faces:number[]):void {
  for(const [lead,tail,bank] of MONSOON_DRAIN_WINDOWS){
    if(side!==bank || to<=lead || from>=tail)continue;
    const first=Math.max(lead,from), last=Math.min(to,tail), start=xyz.length/3, n=SECTION.length;
    const rows=[first];
    for(let s=(Math.floor(first/12)+1)*12;s<last;s+=12)rows.push(s);
    rows.push(last);
    for(const [row,s] of rows.entries()){
      const f=sampleMonsoonRoute('ground',s);
      const seat=MathUtils.smoothstep(Math.min(s-lead,tail-s),0,20);
      const damp=.90+.10*Math.sin(s*.074);
      for(const [i,[lateral,raise]] of SECTION.entries()){
        const x=side*lateral,h=monsoonTerrainHeight(s,x)-.08+seat*(raise+.08);
        xyz.push(f.point[0]+f.right[0]*x,h,f.point[2]+f.right[2]*x);
        const ink=tint[i]!;
        rgb.push(ink.r*damp,ink.g*damp,ink.b*damp);
        if(row&&i){
          const v=start+row*n+i;
          if(side<0)faces.push(v-n-1,v-1,v,v-n-1,v,v-n);
          else faces.push(v-n-1,v,v-1,v-n-1,v-n,v);
        }
      }
    }
  }
}

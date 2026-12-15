import { Color, MathUtils } from 'three';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

export const MONSOON_DRAIN_WINDOWS = [
  // The two entry sub-sections between the wet-stone runs get their own short gutters.
  [200,440,1], [485,1065,-1], [1325,1795,1], [1840,2020,1], [2060,2520,-1],
  [5760,6320,1], [7520,8120,-1], [8540,9000,1],
  // Opposite the exposed retaining walls, after the last alternate rejoins.
  [10836,11200,-1], [11400,11640,1], [12156,12444,1],
] as const;

const SECTION = [
  [15.22,-.018,'#4c6050'],[15.45,.38,'#677761'],[15.94,.11,'#2c3933'],
  [16.24,.10,'#34443d'],[16.54,.40,'#526b50'],[16.82,-.05,'#435642'],
] as const;
const RIDGE_SECTION = [
  [14.25,-.025,'#4d5952'],[14.54,.46,'#778178'],[14.93,.115,'#293a39'],
  [15.33,.11,'#34433f'],[15.75,.49,'#66786a'],[16.12,-.055,'#465749'],
] as const;
const tint = SECTION.map(([,,hex]) => new Color(hex));
const ridgeTint = RIDGE_SECTION.map(([,,hex]) => new Color(hex));

/** An inset wet channel on the original terrain mesh, entirely outside the road. */
export function appendMonsoonVergeDrain(from:number,to:number,side:-1|1,
  xyz:number[],rgb:number[],faces:number[]):void {
  for(const [lead,tail,bank] of MONSOON_DRAIN_WINDOWS){
    if(side!==bank || to<=lead || from>=tail)continue;
    const ridge=lead>=10836, section=ridge?RIDGE_SECTION:SECTION, tints=ridge?ridgeTint:tint;
    const first=Math.max(lead,from), last=Math.min(to,tail), start=xyz.length/3, n=section.length;
    const rows=[first];
    for(let s=(Math.floor(first/12)+1)*12;s<last;s+=12)rows.push(s);
    // Denser rows only at the scupper keep its turn smooth at chunk cuts.
    if(ridge)for(const offset of [18,12,6,3]){
      const s=tail-offset;
      if(s>first&&s<last&&!rows.includes(s))rows.push(s);
    }
    rows.push(last);
    if(ridge)rows.sort((a,b)=>a-b);
    for(const [row,s] of rows.entries()){
      const f=sampleMonsoonRoute('ground',s);
      const seat=MathUtils.smoothstep(Math.min(s-lead,tail-s),0,20);
      const damp=.90+.10*Math.sin(s*.074);
      // The open end bends away from the lane then buries itself into the bank.
      const turn=ridge?2.75*MathUtils.smoothstep(s,tail-18,tail):0;
      for(const [i,[lateral,raise]] of section.entries()){
        const x=side*(lateral+turn),h=monsoonTerrainHeight(s,x)-.08+seat*(raise+.08);
        xyz.push(f.point[0]+f.right[0]*x,h,f.point[2]+f.right[2]*x);
        const ink=tints[i]!;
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

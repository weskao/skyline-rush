import { trackFrame } from './track-paths.ts';
import { terrainHeight } from './world-tour-terrain-profile.js';
import { alpineRackHeight, alpineRackPoint } from './alpine-rack-bed.ts';

export const ALPINE_RACK_PORTALS = [
  {front:3206,back:3173}, {front:4888,back:4928},
] as const;

const BORE=[
  [21.15,-.75],[21.15,3.25],[22.29,5.11],
  [25.82,5.11],[27.10,3.25],[27.10,-.75],
] as const;
const FACADE=[
  [18.65,-.95],[18.65,4.02],[20.84,6.37],
  [27.37,6.37],[30.1,4.02],[30.1,-.95],
] as const;
const STONE=[1.62,1.55,1.56], SNOW=[3.70,3.69,4.23], MORTAR=[1.19,1.13,1.21];
const LINING=[.87,.86,.89], DEEP=[.18,.19,.23], END_ROCK=[1.38,1.42,1.48];
const LENS=[5.1,3.02,1.32], RECESS=[.64,.51,.36];
type Point = ReturnType<typeof alpineRackPoint>;
type Section = readonly (readonly [number,number])[];

/** No dark billboard across the mouth: each aperture has a swept solid lining and a recessed cap. */
export function appendAlpineRackPortals(vertices:number[],triangles:number[],colors:number[],
  start:number,end:number,side:number,low:boolean) {
  if(side!==-1)return;
  const frames=new Map<number,readonly [ReturnType<typeof trackFrame>,number]>();
  const at=(s:number,x:number,y:number)=>{
    let data=frames.get(s);
    if(!data){
      data=[trackFrame('alpine',s,true),alpineRackHeight(s)];
      frames.set(s,data);
    }
    return alpineRackPoint(s,x,data[1]+y,data[0]);
  };
  const polygon=(tint:number[],a:Point,b:Point,c:Point,d?:Point)=>{
    const i=vertices.length/3;
    if(d){
      vertices.push(...a,...b,...c,...d);
      triangles.push(i,i+1,i+2,i+1,i+3,i+2);
    }else{
      vertices.push(...a,...b,...c);
      triangles.push(i,i+1,i+2);
    }
    for(let j=0;j<(d?4:3);j++)colors.push(...tint);
  };
  const bend=(section:Section,n:number,s:number,t:number)=>{
    const a=section[n]!,b=section[n+1]!;
    return at(s,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
  };
  for(const {front,back} of ALPINE_RACK_PORTALS){
    const lo=Math.min(front,back), hi=Math.max(front,back);
    const from=Math.max(start,lo),to=Math.min(end,hi);
    if(to<=from)continue;
    const leading=Math.sign(back-front);
    const slices=[from];
    for(let s=lo+(Math.floor((from-lo)/4)+1)*4;s<to;s+=4)slices.push(s);
    slices.push(to);
    for(let row=1;row<slices.length;row++){
      const a=slices[row-1]!, b=slices[row]!;
      const towardDark=1-Math.min(Math.abs(a-front),Math.abs(b-front))/(hi-lo);
      const tint=LINING.map(c=>c*(.25+.75*towardDark));
      for(let n=0;n<BORE.length-1;n++){
        polygon(tint,bend(BORE,n,a,0),bend(BORE,n,b,0),bend(BORE,n,a,1),bend(BORE,n,b,1));
        polygon(n===2?SNOW:END_ROCK,bend(FACADE,n,b,0),bend(FACADE,n,a,0),bend(FACADE,n,b,1),bend(FACADE,n,a,1));
      }
    }
    // Three crown fittings baked into the opaque bank. Each centre owns
    // its whole fixture, so chunk boundaries cannot duplicate the lamps.
    if(!low)for(const depth of [5,14,23]){
      const s=front+leading*depth;
      if(s<from||s>=to)continue;
      polygon(RECESS,at(s-.85,23.78,4.97),at(s+.85,23.78,4.97),
        at(s-.85,24.32,4.97),at(s+.85,24.32,4.97));
      polygon(LENS,at(s-.67,23.94,4.89),at(s+.67,23.94,4.89),
        at(s-.67,24.16,4.89),at(s+.67,24.16,4.89));
    }
    if(front>=start&&front<end){
      for(let n=0;n<BORE.length-1;n++){
        polygon(MORTAR,bend(BORE,n,front,0),bend(BORE,n,front,1),bend(FACADE,n,front,0),bend(FACADE,n,front,1));
        const blocks=low?(n===2?3:2):(n===2?6:4);
        for(let i=0;i<blocks;i++){
          const f=front-leading*(.06+(i%2)*.012),a=i/blocks+.013,b=(i+1)/blocks-.013;
          const tint=STONE.map(c=>c*(.89+((i*13+n*7)%9)*.028));
          polygon(tint,bend(BORE,n,f,a),bend(BORE,n,f,b),bend(FACADE,n,f,a),bend(FACADE,n,f,b));
        }
      }
    }
    if(back>=start&&back<end){
      const centre=at(back,24.1,1.35);
      for(let n=0;n<BORE.length-1;n++)
        polygon(DEEP,bend(BORE,n,back,0),bend(BORE,n,back,1),centre);
      polygon(DEEP,at(back,27.10,-.75),at(back,21.15,-.75),centre);
      const heel=back+leading*.12, rock=at(heel,24.1,1.35);
      // Carry the reference's brighter crown and darker, grounded granite
      // down the existing opaque rear cap. Shared-edge colors stay continuous.
      const crownTones=[.87,.98,1.13,1.11,.96,.86];
      for(let n=0;n<FACADE.length;n++){
        const next=(n+1)%FACADE.length,a=FACADE[n]!,b=FACADE[next]!;
        polygon(END_ROCK,at(heel,a[0],a[1]),at(heel,b[0],b[1]),rock);
        if(!low){
          const tone=[crownTones[n]!,crownTones[next]!,.94];
          for(let corner=0;corner<3;corner++)for(let channel=0;channel<3;channel++)
            colors[colors.length-9+corner*3+channel]=END_ROCK[channel]!*tone[corner]!;
        }
      }
      // Plant the rear granite cheeks into the actual slope; the lower
      // shoulder can be several metres below the raised rack floor here.
      const toe=back+leading*4.75;
      const ground=(s:number,x:number)=>terrainHeight('alpine',s,-1,x)!-alpineRackHeight(s);
      for(const [left,right] of [[18.65,22.1],[26.55,30.1]] as const){
        const rim=(s:number,x:number,atHeel:boolean)=>at(s,x,
          atHeel?Math.max(-.95,ground(s,x)+.14):ground(s,x)+.18);
        const sunk=(s:number,x:number)=>at(s,x,ground(s,x)-.45);
        const a=rim(heel,left,true),b=rim(heel,right,true),c=rim(toe,left,false),d=rim(toe,right,false);
        const lowA=sunk(heel,left),lowB=sunk(heel,right),lowC=sunk(toe,left),lowD=sunk(toe,right);
        polygon(END_ROCK,a,b,c,d);
        polygon(STONE,lowA,a,lowC,c);
        polygon(STONE,b,lowB,d,lowD);
        polygon(MORTAR,lowB,lowA,b,a);
        polygon(END_ROCK,lowC,lowD,c,d);
      }

    }
  }
}

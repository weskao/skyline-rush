import { trackFrame } from './track-paths.ts';
import { terrainHeight } from './world-tour-terrain-profile.js';

export const ALPINE_RACK_FROM=3180, ALPINE_RACK_TO=4920;
const BED_L=20.2, BED_R=28.2, PITCH=8;
const ROCK=[1.39,1.38,1.55], BALLAST=[1.42,1.36,1.39];
const SLEEPER=[1.32,.80,.62], STEEL=[2.70,2.80,3.15], WEB=[1.41,1.65,2.02];
const TOOTH=[1.91,2.07,2.45];
type Point = readonly [number,number,number];
export type AlpineRackFascia = readonly [vertex:number, from:number, to:number];

export function alpineRackPoint(s:number,lateral:number,height:number,f=trackFrame('alpine',s,true)):Point {
  return [
    f.point.x - f.right[0]*lateral + f.up[0]*height,
    f.point.y - f.right[1]*lateral + f.up[1]*height,
    f.point.z - f.right[2]*lateral + f.up[2]*height,
  ];
}
const land=(s:number,offset:number)=>terrainHeight('alpine',s,-1,offset)??0;
export const alpineRackHeight=(s:number)=>land(s,BED_R)+.20;
export function alpineRackSection(s:number) {
  const level=alpineRackHeight(s);
  return [
    alpineRackPoint(s,BED_L,land(s,BED_L)-.18), alpineRackPoint(s,BED_L,level-.10),
    alpineRackPoint(s,BED_R,level-.10), alpineRackPoint(s,22.65,level+.32), alpineRackPoint(s,25.5,level+.32),
  ];
}

/** Real slope-linked rail strips and central rack; baked into the existing left terrain batch. */
export function appendAlpineRackBed(vertices:number[],triangles:number[],colors:number[],
  start:number,end:number,side:number,low:boolean,fascia?:AlpineRackFascia[]) {
  const from=Math.max(start,ALPINE_RACK_FROM),to=Math.min(end,ALPINE_RACK_TO);
  if(side!==-1||to<=from)return;
  const frames=new Map<number,ReturnType<typeof trackFrame>>();
  const position=(s:number,x:number,y:number)=>{
    let f=frames.get(s);
    if(!f){f=trackFrame('alpine',s,true);frames.set(s,f);}
    return alpineRackPoint(s,x,y,f);
  };
  const quad=(a:Point,b:Point,c:Point,d:Point,c3:number[])=>{
    const ix=vertices.length/3;
    vertices.push(...a,...b,...c,...d);
    triangles.push(ix,ix+1,ix+2,ix+1,ix+3,ix+2);
    for(let k=0;k<4;k++)colors.push(...c3);
  };
  const rows=[from];
  for(let s=(Math.floor(from/PITCH)+1)*PITCH;s<to;s+=PITCH)rows.push(s);
  rows.push(to);
  for(let row=1;row<rows.length;row++){
    const a=rows[row-1],b=rows[row],y=alpineRackHeight(a),z=alpineRackHeight(b);
    fascia?.push([vertices.length/3,a,b]);
    quad(position(a,BED_L,land(a,BED_L)-.18),
      position(b,BED_L,land(b,BED_L)-.18),
      position(a,BED_L,y-.10),position(b,BED_L,z-.10),ROCK);
    quad(position(a,BED_L,y-.10),position(b,BED_L,z-.10),position(a,BED_R,y-.10),position(b,BED_R,z-.10),BALLAST);
    for(const [lane,w,h] of [[22.65,.16,.36],[25.5,.16,.36],[24.075,.25,.23]] as const){
      const x=lane-w*.5, r=lane+w*.5;
      quad(position(a,x,y-.04),position(b,x,z-.04),position(a,x,y+h),position(b,x,z+h),WEB);
      quad(position(a,x,y+h),position(b,x,z+h),position(a,r,y+h),position(b,r,z+h),STEEL);
      quad(position(a,r,y+h),position(b,r,z+h),position(a,r,y-.04),position(b,r,z-.04),WEB);
    }
  }
  const ties=(step:number,phase:number,visit:(s:number)=>void)=>{
    for(let i=Math.ceil((from-phase)/step);i*step+phase<to;i++){
      const s=i*step+phase;
      if(s>=ALPINE_RACK_FROM+.55&&s<=ALPINE_RACK_TO-.55)visit(s);
    }
  };
  ties(low?8:4,2,s=>{
    const a=s-.39,b=s+.39,y=alpineRackHeight(a)+.09,z=alpineRackHeight(b)+.09;
    quad(position(a,21.6,y),position(b,21.6,z),position(a,26.75,y),position(b,26.75,z),SLEEPER);
  });
  if(!low)ties(2,1,s=>{
    const a=s-.25,b=s+.25,y=alpineRackHeight(a)+.35,z=alpineRackHeight(b)+.35;
    quad(position(a,23.90,y),position(b,23.90,z),position(a,24.25,y),position(b,24.25,z),TOOTH);
  });
}

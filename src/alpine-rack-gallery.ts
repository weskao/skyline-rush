import { trackFrame } from './track-paths.ts';
import { alpineRackHeight, alpineRackPoint } from './alpine-rack-bed.ts';
import { terrainHeight } from './world-tour-terrain-profile.js';

export const ALPINE_GALLERY = [3480, 3708] as const;
const PITCH=19, STUD=19.4, BACK=29.65;
const CONCRETE=[1.65,1.62,1.65], DARK=[1.20,1.22,1.29], SNOW=[3.3,3.3,3.74];
const AMBER=[5.6,3.2,1.14], FRAME=[1.29,1.30,1.40], PLATE=[2.78,1.99,.86];
const LIMESTONE_SLAB=[2.52,2.02,1.82], LIMESTONE_POST=[3.06,2.38,1.94], RETAINING_STONE=[1.74,1.45,1.27];
type Point = ReturnType<typeof alpineRackPoint>;

/** Opaque trackside shelter. Bake into the same streamed mesh as the rack railway. */
export function appendAlpineRackGallery(vertices:number[],triangles:number[],colors:number[],
  start:number,end:number,side:number,low:boolean,finite=true) {
  const [lead,tail]=ALPINE_GALLERY, from=Math.max(start,lead), to=Math.min(end,tail);
  if(side!==-1||to<=from)return;
  // Tint only existing stone faces; leave snow, frames and lamps as they were.
  const detailed=!low&&finite, slab=detailed?LIMESTONE_SLAB:CONCRETE,
    post=detailed?LIMESTONE_POST:CONCRETE, retaining=detailed?RETAINING_STONE:DARK;
  const stations=new Map<number,readonly [ReturnType<typeof trackFrame>,number]>();
  const position=(s:number,x:number,y:number)=>{
    let profile=stations.get(s);
    if(!profile){
      profile=[trackFrame('alpine',s,true),alpineRackHeight(s)];
      stations.set(s,profile);
    }
    return alpineRackPoint(s,x,profile[1]+y,profile[0]);
  };
  const surface=(a:Point,b:Point,c:Point,d:Point,tint:number[])=>{
    const i=vertices.length/3;
    vertices.push(...a,...b,...c,...d);
    triangles.push(i,i+1,i+2,i+1,i+3,i+2);
    for(let j=0;j<4;j++)colors.push(...tint);
  };
  // Shared endpoints are sampled using the same absolute stations, including
  // artificial chunk cuts. Draw end faces only at real structural boundaries.
  const prism=(a:number,b:number,x:number,r:number,y:number,h:number,t:number[],cap:boolean)=>{
    const ab=position(a,x,y), bb=position(b,x,y), ac=position(a,r,y), bc=position(b,r,y);
    const at=position(a,x,h), bt=position(b,x,h), ar=position(a,r,h), br=position(b,r,h);
    surface(at,bt,ar,br,t);
    surface(ac,bc,ab,bb,t);
    surface(ab,bb,at,bt,t);
    surface(ar,br,ac,bc,t);
    if(cap||a===lead)surface(ab,at,ac,ar,t);
    if(cap||b===tail)surface(bb,bc,bt,br,t);
  };
  const slices=[from];
  for(let s=lead+(Math.floor((from-lead)/(PITCH/2))+1)*PITCH/2;s<to;s+=PITCH/2)slices.push(s);
  slices.push(to);
  for(let i=1;i<slices.length;i++){
    const a=slices[i-1]!, b=slices[i]!;
    prism(a,b,18.65,30.05,5.74,6.27,slab,false);
    prism(a,b,18.79,29.98,6.27,6.49,SNOW,false);
    prism(a,b,18.85,19.7,5.42,5.74,FRAME,false);
    // The uphill wall forms a solid retaining back and hides the ground contact.
    prism(a,b,BACK,30.32,-1.15,5.75,retaining,false);
  }
  // Own each whole post by its centre, even if its base straddles a chunk cut.
  for(let s=lead+1.2;s<tail;s+=PITCH){
    if(s>=from&&s<to){
      const base=Math.min(-.35,(terrainHeight('alpine',s,-1,STUD)??0)-alpineRackHeight(s)-.18);
      prism(s-.80,s+.80,STUD-.59,STUD+.65,base,5.74,post,true);
      prism(s-1.01,s+1.01,STUD-.77,STUD+.72,base-.12,base+.48,retaining,true);
      if(!low)prism(s-.40,s+.40,STUD-.612,STUD-.59,1.17,1.88,PLATE,true);
    }
    const lamp=s+9;
    if(!low&&lamp>=from&&lamp<to&&lamp+.65<tail){
      prism(lamp-.66,lamp+.66,21.04,21.64,5.49,5.74,FRAME,true);
      prism(lamp-.42,lamp+.42,21.13,21.56,5.44,5.49,AMBER,true);
    }
  }
}

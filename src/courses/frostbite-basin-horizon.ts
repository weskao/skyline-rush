import {BufferGeometry,Color,Float32BufferAttribute,MathUtils} from 'three';
import {FROSTBITE_TRACK,frostbiteFrame} from './frostbite-race.ts';

const END=FROSTBITE_TRACK.length, finish=frostbiteFrame(END);
const WALLS=[
  [12890,-1,101,156,36,38], [13310,1,84,206,43,40],
  [13690,-1,99,170,37,53], [13980,1,91,216,39,54],
  [14240,-1,106,148,48,50], [14465,1,125,163,53,59],
] as const;
// A sheared ice face on the road side with a rolled-back snow cap, not a cone.
const BANK=([
  [-.47,-.12,'#98c4dc'],[-.54,.26,'#4792b1'],[-.41,.72,'#519dbb'],[-.22,.94,'#86bdde'],
  [.02,1.0,'#f1faff'],[.46,.84,'#d1e8f2'],[.67,.31,'#a1c6d9'],[.45,-.16,'#b8d3e3'],
] as const).map(([side,lift,pigment])=>[side,lift,new Color(pigment)] as const);
type Ground=(x:number,z:number,y:number)=>number;
type Bucket={p:number[];colors:number[];uv:number[];i:number[]};
const RIDGE_EXPOSURE=[0,.46,.70,.28,0,0,0,0] as const;

function frame(station:number) {
  if(station<=END)return frostbiteFrame(station);
  const {point,forward}=finish,d=station-END;
  return {...finish,point:{x:point.x+forward[0]*d,y:point.y+forward[1]*d,z:point.z+forward[2]*d}};
}

/** Distant shoulders for the basin's skyline, merged into terrain behind
 * the original ice ledges. Their footprint and elevation are scene-only. */
export function buildFrostbiteBasinHorizon(tile:number,ground:Ground) {
  const buckets=new Map<string,Bucket>(), ink=new Color(), span=BANK.length;
  for(const [k,[s,side,inset,length,width,height]] of WALLS.entries()){
    const {point,right}=frame(s), cx=point.x+side*inset*right[0], cz=point.z+side*inset*right[2];
    const key=Math.floor(cx/tile)+','+Math.floor(cz/tile);
    const b=buckets.get(key)??{p:[],colors:[],uv:[],i:[]};
    buckets.set(key,b);
    const first=b.p.length/3, rows=9;
    for(let j=0;j<rows;j++){
      const t=j/(rows-1), at=s+(t-.5)*length;
      const {point,right}=frame(at);
      const heightEnvelope=.19+.81*MathUtils.smoothstep(t,.03,.23)*(1-MathUtils.smoothstep(t,.76,.97));
      const iceExposure=MathUtils.smoothstep(t,0,.24)*(1-MathUtils.smoothstep(t,.76,1));
      const variation=.95+.13*Math.sin(j*1.51+k*.81)+.075*Math.cos(j*2.8+k);
      for(const [a,[depth,lift,tint]] of BANK.entries()){
        const wedge=Math.sin(j*2.35+a*.82+k)*2.9;
        const lateral=side*(inset+depth*width+wedge);
        const x=point.x+right[0]*lateral,z=point.z+right[2]*lateral;
        const y=ground(x,z,point.y)-2.5+lift*height*heightEnvelope*variation;
        b.p.push(x,y,z);
        // Existing frostbite strata interpret negative V as partially exposed ice.
        // Keep U, snowcaps and the backs/buried ends at their original mask.
        b.uv.push(0, RIDGE_EXPOSURE[a] && iceExposure ? -RIDGE_EXPOSURE[a]*iceExposure : 0);
        ink.copy(tint).multiplyScalar(.83+.18*(.5+.5*Math.cos(j*1.8+a*1.31+k))).toArray(b.colors,b.colors.length);
        // Left and right are mirrored; each exterior face must face out.
        if(j){
          const prev=first+(j-1)*span+a,next=first+(j-1)*span+(a+1)%span;
          if(side===-1)b.i.push(prev,prev+span,next,next,prev+span,next+span);
          else b.i.push(prev,next,prev+span,next,next+span,prev+span);
        }
      }
    }
    const far=first+(rows-1)*span;
    for(let j=1;j<span-1;j++){
      if(side===-1)b.i.push(first,first+j,first+j+1,far,far+j+1,far+j);
      else b.i.push(first,first+j+1,first+j,far,far+j,far+j+1);
    }
  }
  return new Map([...buckets].map(([key,b])=>{
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(b.p,3));
    g.setAttribute('color',new Float32BufferAttribute(b.colors,3));
    g.setAttribute('uv',new Float32BufferAttribute(b.uv,2));
    g.setIndex(b.i);
    g.computeVertexNormals();
    return [key,g] as const;
  }));
}

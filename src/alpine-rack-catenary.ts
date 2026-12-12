import { trackFrame } from './track-paths.ts';
import { alpineRackHeight, alpineRackPoint } from './alpine-rack-bed.ts';

// Stop the wire inside each portal or snow-gallery, not in open air.
export const ALPINE_CABLE_RANGES=[[3194,3491],[3697,4901]] as const;
const MAST=[.73,.78,.86], FITTING=[1.35,1.39,1.46], WIRE=[.49,.52,.57], CONCRETE=[1.26,1.24,1.27];
const MAST_X=20.85, RAIL_X=24.075, SPAN=44;
type Point=ReturnType<typeof alpineRackPoint>;

/** Two continuous dark wire profiles and cantilevered steel posts in the existing left bank draw. */
export function appendAlpineRackCatenary(vertices:number[],indices:number[],colors:number[],
  from:number,to:number,side:number,low:boolean):void{
  if(side!==-1||low)return;
  const frames=new Map<number,readonly [ReturnType<typeof trackFrame>,number]>();
  const at=(s:number,x:number,y:number)=>{
    let datum=frames.get(s);
    if(!datum){datum=[trackFrame('alpine',s,true),alpineRackHeight(s)];frames.set(s,datum);}
    return alpineRackPoint(s,x,y+datum[1],datum[0]);
  };
  const quad=(a:Point,b:Point,c:Point,d:Point,tint:number[])=>{
    const first=vertices.length/3;
    vertices.push(...a,...b,...c,...d);
    indices.push(first,first+1,first+2,first+1,first+3,first+2);
    for(let i=0;i<4;i++)colors.push(...tint);
  };
  const beam=(s:number,x:number,fromY:number,toX:number,toY:number,half:number,tint:number[])=>{
    // Two perpendicular ribbons make steel members visible from the roadway and above.
    quad(at(s-half,x,fromY),at(s+half,x,fromY),at(s-half,toX,toY),at(s+half,toX,toY),tint);
    quad(at(s,x-half,fromY-half),at(s,x+half,fromY+half),at(s,toX-half,toY-half),at(s,toX+half,toY+half),tint);
  };

  for(const [begin,finish] of ALPINE_CABLE_RANGES){
    const start=Math.max(from,begin), end=Math.min(to,finish);
    if(end<=start)continue;
    const visit=(s:number)=> (s-begin)/SPAN;
    const offset=(s:number)=>.21*Math.cos(Math.PI*visit(s));
    const height=(s:number,h:number)=>Math.min(h,4.65+Math.min(s-begin,finish-s)*.022);
    const contact=(s:number)=>height(s,4.54);
    const messenger=(s:number)=>height(s,5.36-.36*(1-Math.cos(2*Math.PI*visit(s)))*.5);
    for(let s=start;s<end;){
      const t=Math.min(end,begin+(Math.floor((s-begin)/11)+1)*11);
      const x=RAIL_X+offset(s),u=RAIL_X+offset(t);
      for(const line of [contact,messenger]){
        const low=line(s),high=line(t),wide=.037;
        quad(at(s,x-wide,low),at(t,u-wide,high),at(s,x+wide,low),at(t,u+wide,high),WIRE);
        quad(at(s,x,low-wide),at(t,u,high-wide),at(s,x,low+wide),at(t,u,high+wide),WIRE);
      }
      s=t;
    }

    for(let n=Math.max(0,Math.ceil((start-begin-22)/SPAN));begin+22+n*SPAN<end;n++){
      const s=begin+22+n*SPAN,x=RAIL_X+offset(s);
      beam(s,x,contact(s),x,messenger(s),.034,WIRE);
    }
    for(let n=Math.max(1,Math.ceil((start-begin)/SPAN));begin+n*SPAN<end;n++){
      const s=begin+n*SPAN;
      if(s+18>finish)continue;
      quad(at(s-.58,MAST_X-.41,.03),at(s+.58,MAST_X-.41,.03),
        at(s-.58,MAST_X+.41,.03),at(s+.58,MAST_X+.41,.03),CONCRETE);
      const wire=RAIL_X+offset(s);
      beam(s,MAST_X,-.63,MAST_X,5.71,.19,MAST);
      beam(s,MAST_X,5.43,wire,5.43,.105,FITTING);
      beam(s,MAST_X,4.46,wire-.14,5.43,.082,MAST);
      beam(s,wire,contact(s),wire,messenger(s),.048,FITTING);
    }
  }
}

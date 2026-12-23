import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { sampleStormlineRoad } from './stormline-course-graph.ts';
import { addStormlineFloodSlabs } from './stormline-flood-slabs.ts';

const EDGE='flood-street', BRIDGE_CLEAR=216; // before this the bridge ramp is lower than the bank
const CONCRETE=0x65737f, PIER=0x71808b, IRON=0x232c35, AMBER=new Color(0xff9a2e).multiplyScalar(4);
// The six faces of a box whose corners run lateral, then height, then depth.
const FACES=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]] as const;

/**
 * Appends the bank under the skyway bridge and the outlet at the channel's end to the floodway's own mesh.
 * Medium and High only: both stay behind every index that Low draws.
 */
export function appendStormlineFloodOutlet(nearest:number,length:number,width:number,
  xyz:number[],rgb:number[],flow:number[],indices:number[]){
  const from=xyz.length/3, firstIndex=indices.length;
  const empty=new BufferGeometry().setIndex([]);
  for(const name of ['position','normal','color'])empty.setAttribute(name,new Float32BufferAttribute([],3));
  const bank=addStormlineFloodSlabs(empty,EDGE,BRIDGE_CLEAR,length,width,sampleStormlineRoad);
  for(const v of bank.getAttribute('position').array)xyz.push(v);
  for(const v of bank.getAttribute('color').array)rgb.push(v);
  for(const i of bank.getIndex()!.array)indices.push(from+i);
  const outletFrom=xyz.length/3;

  const {point,right}=sampleStormlineRoad(EDGE,length), before=sampleStormlineRoad(EDGE,length-1).point;
  const x=point[0]-before[0], z=point[2]-before[2], norm=Math.hypot(x,z), tint=new Color();
  // Lateral metres count from the near coping, depth runs downstream from the street's end.
  const box=(a:number,b:number,lo:number,hi:number,near:number,far:number,color:number|Color,faces:number=FACES.length)=>{
    const corners=[near,far].flatMap(d=>[lo,hi].flatMap(y=>[a,b].map(l=>[l+nearest,y,d] as const)));
    tint.set(color);
    for(const face of FACES.slice(0,faces)){
      const n=xyz.length/3;
      for(const corner of face){
        const [l,y,d]=corners[corner]!;
        xyz.push(point[0]-right[0]*l+x/norm*d,y,point[2]-right[2]*l+z/norm*d);
        rgb.push(tint.r,tint.g,tint.b);
      }
      indices.push(n,n+1,n+2,n,n+2,n+3);
    }
  };
  box(.1,14,2.84,4.3,.25,1.9,CONCRETE);
  box(8.06,14,-.18,2.84,.25,1.9,CONCRETE);
  for(const l of [-.1,7.75])box(l,l+.7,-.18,4.62,-1.1,.25,PIER); // a pier on each side of the open mouth
  for(let l=1.7;l<7.2;l+=1.1)box(l,l+.16,-.17,2.07,-.06,.1,IRON,1);
  for(const l of [2,4.2,6.4])box(l,l+.9,3.3,3.55,.2,.25,AMBER,1);
  while(flow.length<xyz.length)flow.push(0);
  return {from,outletFrom,to:xyz.length/3,firstIndex,lastIndex:indices.length};
}

import { trackFrame } from './track-paths.ts';

export const TAIPEI_GATE_HATCH=Object.freeze(Array.from({length:27},(_,i)=>1856+i*8));
const HATCH_LANE=-10.50, ANGLE=.54, COS=Math.cos(ANGLE), SIN=Math.sin(ANGLE);
type Frame=ReturnType<typeof trackFrame>;
type V3=readonly [number,number,number];
type Batch={count:number};
type Draw<T extends Batch>=(mesh:T,index:number,id:string,s:number,lateral:number,height:number,
  size:[number,number,number],origin:number,frame:Frame)=>void;
const frames=new Map<number,Frame>();

function getFrame(station:number):Frame{
  let frame=frames.get(station);
  if(frame)return frame;
  const f=trackFrame('taipei',station,true);
  const turn=(a:V3,b:V3,weight:number):[number,number,number]=>
    [a[0]*COS+b[0]*weight,a[1]*COS+b[1]*weight,a[2]*COS+b[2]*weight];
  frame={...f,point:{
    ...f.point,x:f.point.x+f.right[0]*HATCH_LANE,y:f.point.y+f.right[1]*HATCH_LANE,z:f.point.z+f.right[2]*HATCH_LANE,
  },right:turn(f.right,f.forward,-SIN),forward:turn(f.forward,f.right,SIN)};
  frames.set(station,frame);
  return frame;
}

/** Reuse the lane marking draw; rotate only the narrow paint bars, not their lane positions. */
export function appendTaipeiGateHatch<T extends Batch>(mesh:T,draw:Draw<T>,id:string,from:number,to:number,
  origin:number,quality:string,endless:boolean):void {
  if(id!=='taipei'||quality==='low'||endless)return;
  let index=mesh.count;
  for(const station of TAIPEI_GATE_HATCH){
    if(station<from||station>=to)continue;
    draw(mesh,index++,id,station,0,.081,[.28,.022,2.7],origin,getFrame(station));
  }
  mesh.count=index;
}

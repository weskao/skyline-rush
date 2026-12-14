import { Box3, BufferAttribute, BufferGeometry, DynamicDrawUsage, LineBasicMaterial, LineSegments,
  Sphere, Vector3, type Group } from 'three';
import type { VfxQuality } from '../vfx-settings.ts';

const DROP_BOTTOM = 7, DROP_SPAN = 28, DROP_LENGTH = 2;
const DROP_SLANT_X = .4, DROP_SLANT_Z = .25;
const DROPS_PER_250M = {low:120,medium:210,high:320} as const;
const density=(metres:number,quality:VfxQuality)=>Math.max(1,Math.round(DROPS_PER_250M[quality]*metres/250));

export function makeMonsoonRain(group:Group,from:number,to:number,initial:VfxQuality,
  seed:(n:number)=>number,location:(s:number,lateral:number)=>Vector3) {
  const span=to-from, capacity=density(span,initial), data=new Float32Array(capacity*6);
  const origins=new Float64Array(capacity*4);
  const envelope=new Box3(), corner=new Vector3();
  for(let i=0;i<capacity;i++){
    const p=location(from+span*seed(i*7+from),(seed(i*11+to)-.5)*90);
    origins.set([p.x,p.y,p.z,seed(i+from)*DROP_SPAN],i*4);
    envelope.expandByPoint(corner.set(p.x-DROP_SLANT_X,p.y+DROP_BOTTOM-DROP_LENGTH,p.z-DROP_SLANT_Z));
    envelope.expandByPoint(corner.set(p.x,p.y+DROP_BOTTOM+DROP_SPAN,p.z));
  }
  const geometry=new BufferGeometry();
  // The live vertex buffer is animated and starts zeroed; bound every possible
  // drop endpoint instead, with a margin for Float32 world coordinates.
  geometry.boundingBox=envelope.expandByScalar(.01);
  geometry.boundingSphere=envelope.getBoundingSphere(new Sphere());
  const positions=new BufferAttribute(data,3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position',positions);
  const rain=new LineSegments(geometry,new LineBasicMaterial({
    color:'#b6d7dc',transparent:true,opacity:.21,depthWrite:false,
  }));
  rain.name='monsoon-animated-rain';
  group.add(rain);
  let drawn=0, uploaded=0, initialized=0, lastTime=Number.NaN;
  return (t:number,reduced:boolean,quality:VfxQuality)=>{
    rain.visible=!reduced;
    if(reduced)return;
    const count=Math.min(capacity,density(span,quality));
    if(drawn!==count){
      drawn=count;
      geometry.setDrawRange(0,2*count);
    }
    const start=t===lastTime?uploaded:0;
    if(start>=count)return;
    // A tier increase may expose new drops, but their horizontal endpoints
    // and slant never animate. Keep their values in the existing buffer.
    for(let i=initialized;i<count;i++){
      const origin=i*4, index=i*6;
      const x=origins[origin]!,z=origins[origin+2]!;
      data[index]=x;data[index+2]=z;
      data[index+3]=x-DROP_SLANT_X;data[index+5]=z-DROP_SLANT_Z;
    }
    initialized=Math.max(initialized,count);
    const descent=t*14;
    for(let i=start;i<count;i++){
      const origin=i*4, index=i*6, y=origins[origin+1]!;
      const h=DROP_BOTTOM+((origins[origin+3]!-descent)%DROP_SPAN+DROP_SPAN)%DROP_SPAN;
      data[index+1]=y+h;data[index+4]=y+h-DROP_LENGTH;
    }
    lastTime=t; uploaded=count;
    positions.clearUpdateRanges();
    positions.addUpdateRange(start*6,(count-start)*6);
    positions.needsUpdate=true;
  };
}

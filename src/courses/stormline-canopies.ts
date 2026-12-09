import { Matrix4, Quaternion, Vector3 } from 'three';
import type { RoadSampler } from './stormline-scenery.ts';

const STATIONS:Readonly<Record<string,readonly number[]>>={
  'downcity-s':[130,490,875,1150],
  'hairpin-east':[270,740,1180,1530],
};
const FLOOR=-.25, FRAME=0x77868e, ROOF=0x344551, EDGE=0x566977, AMBER=0xc08d50;

export function stormlineCanopyParts(edge:string,from:number,to:number,width:number,sample:RoadSampler) {
  const sites=STATIONS[edge]??[], stations:number[]=[], parts:{matrix:Matrix4;color:number;canopySoffit:boolean}[]=[];
  const up=new Vector3(0,1,0), axis=new Vector3(), along=new Vector3(), basis=new Matrix4(), yaw=new Quaternion();
  for(const [i,s] of sites.entries()){
    if(s<from||s>=to)continue;
    stations.push(s);
    const f=sample(edge,s), side=i%2===0?-1:1;
    axis.set(f.right[0],0,f.right[2]).normalize();
    along.crossVectors(axis,up);
    yaw.setFromRotationMatrix(basis.makeBasis(axis,up,along));
    const origin=new Vector3(f.point[0],FLOOR,f.point[2]).addScaledVector(axis,side*(width/2+12));
    function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,canopySoffit=false){
      const position=origin.clone().addScaledVector(axis,x).addScaledVector(up,y).addScaledVector(along,z);
      parts.push({matrix:new Matrix4().compose(position,yaw,new Vector3(w,h,d)),color,canopySoffit});
    }
    // Opaque shelter with an open frontage. The columns are rooted in the
    // same floor as the towers; no glass card extends across the car path.
    box(0,4.28,0,8.6,.42,16.8,ROOF,true);
    box(-side*4.15,4.11,0,.26,.34,16.4,EDGE);
    box(side*4.13,4.05,0,.26,.31,16.4,FRAME);
    for(const z of [-6.9,6.9]){
      box(-side*3.15,1.99,z,.36,3.98,.36,FRAME);
      box(side*3.25,1.99,z,.36,3.98,.36,FRAME);
      box(0,3.93,z,7.3,.26,.39,EDGE);
      box(-side*4.33,4.14,z,.13,.21,1.46,AMBER);
    }
  }
  return {stations,parts};
}

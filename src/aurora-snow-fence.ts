import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {colorBox} from './aurora-lake-rail.ts';
import type {ClassicRoad} from './classic-road-routes.ts';

export const AURORA_SNOW_FENCE_NAME='Aurora timber snow fences';
/** The far snowfield is a plane that rolls 6 m under the car, so the fences stand on it, not on the road profile. */
export const SNOWFIELD_Y=-6;
const BAY=12, POST=4, BEHIND=150, AHEAD=520;
/** from, to, side, lateral at the start and end. Every run stands in a gap between the rock shelves. */
export const AURORA_FENCE_RUNS=[
  [4072,4168,-1,62,62], [4204,4276,-1,45,54], [4286,4334,-1,54,57], [4444,4504,-1,46,56],
  [4684,4744,-1,54,45], [4806,4890,1,46,58], [5164,5236,-1,45,52], [5264,5348,1,56,46],
  [5642,5714,-1,46,52], [5768,5852,1,46,60], [5884,5944,-1,56,46], [5984,6080,1,46,56],
  [6364,6436,-1,45,60], [6604,6676,-1,46,54], [6964,7024,1,56,46], [7324,7408,-1,45,58],
  [7544,7652,-1,58,46], [7784,7892,-1,46,60], [8284,8356,-1,46,54], [8524,8596,-1,58,46],
  [8744,8828,-1,46,58], [9004,9064,-1,46,54], [9124,9196,1,58,46], [9484,9556,-1,46,56],
  [9724,9796,-1,46,58], [9844,9904,1,58,46],
] as const satisfies readonly (readonly [number,number,1|-1,number,number])[];

export function createAuroraSnowFenceGeometry(route:ClassicRoad) {
  const parts:THREE.BufferGeometry[]=[], segments:{from:number;to:number;start:number;end:number}[]=[];
  const from=new THREE.Vector3(), to=new THREE.Vector3(), axis=new THREE.Vector3();
  let count=0;
  const put=(w:number,h:number,d:number,tint:string,turn:number,x:number,y:number,z:number)=>{
    const part=colorBox(w,h,d,tint).rotateY(turn).translate(x,y,z);
    parts.push(part);count+=part.attributes.position!.count;
  };
  for(const [begin,end,side,near,far] of AURORA_FENCE_RUNS){
    const at=(s:number,out:THREE.Vector3)=>{
      const [x,z]=route.point(s,side*THREE.MathUtils.lerp(near,far,(s-begin)/(end-begin)));
      return out.set(x,0,z);
    };
    for(let s=begin;s<end;s+=BAY){
      const start=count, next=Math.min(end,s+BAY);
      at(s,from);at(next,to);
      axis.subVectors(to,from);
      const span=axis.length(), turn=Math.atan2(axis.x,axis.z);
      const x=(from.x+to.x)/2, z=(from.z+to.z)/2;
      for(const [y,tint] of [[.62,'#4b3d33'],[1.24,'#584739'],[1.86,'#4f4036']] as const)
        put(.09,.27,span+.1,tint,turn,x,y,z);
      put(.2,.1,span+.1,'#b9cbd8',turn,x,2.05,z);
      const posts=Math.round(span/POST);
      for(let i=0;i<posts;i++){
        from.lerpVectors(at(s,from),to,i/posts);
        put(.26,2.7,.26,'#3b3029',turn,from.x,1.05,from.z);
      }
      segments.push({from:s,to:next,start,end:count});
    }
  }
  const geometry=mergeGeometries(parts)!;
  for(const part of parts)part.dispose();
  return {geometry,segments};
}

export function createAuroraSnowFence(scene:THREE.Scene) {
  let mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  let owner:ClassicRoad|undefined, segments:ReturnType<typeof createAuroraSnowFenceGeometry>['segments']=[];
  const dispose=()=>{
    if(mesh){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=undefined;}
    owner=undefined;
  };
  return {
    update(route:ClassicRoad,distance:number,enabled:boolean) {
      if(!enabled||!route.elevation){dispose();return;}
      if(!mesh||owner!==route){
        dispose();
        const built=createAuroraSnowFenceGeometry(route);
        segments=built.segments;owner=route;
        mesh=new THREE.Mesh(built.geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}));
        mesh.name=AURORA_SNOW_FENCE_NAME;
        // Only the bays around the car are submitted; the shared bound covers six kilometres.
        mesh.frustumCulled=false;
        scene.add(mesh);
      }
      const first=segments.findIndex(bay=>bay.to>distance-BEHIND);
      let last=segments.length-1;
      while(last>=0&&segments[last]!.from>=distance+AHEAD)last--;
      mesh.visible=first>=0&&first<=last;
      if(!mesh.visible)return;
      // Every box carries 24 vertices and 36 indices.
      const start=segments[first]!.start*1.5;
      mesh.geometry.setDrawRange(start,segments[last]!.end*1.5-start);
      const [x,z]=route.point(distance);
      mesh.position.set(-x,SNOWFIELD_Y,-z);
    },
    hide(){if(mesh)mesh.visible=false;}, dispose,
  };
}

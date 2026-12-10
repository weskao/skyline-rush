import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {ClassicRoad} from './classic-road-routes.ts';
import type {VfxQuality} from './vfx-settings.ts';

const START=68, END=1982, PITCH=28, SIDE=13.34;
export const AURORA_LAKE_RAIL_NAME='Aurora lake-facing steel guardrail';

function colorBox(w:number,h:number,d:number,tint:string) {
  const g=new THREE.BoxGeometry(w,h,d), c=new THREE.Color(tint);
  const rgb=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  g.clearGroups();
  return g;
}

export function createAuroraLakeRailGeometry(route:ClassicRoad) {
  const rows:THREE.BufferGeometry[]=[];
  const segments:{from:number;to:number;start:number;end:number}[]=[];
  const up=new THREE.Vector3(0,1,0), axis=new THREE.Vector3(), cross=new THREE.Vector3(), normal=new THREE.Vector3();
  const orient=new THREE.Matrix4(), point=new THREE.Vector3();
  const at=(m:number)=>{
    const [x,z]=route.point(m,SIDE);
    return new THREE.Vector3(x,route.elevation?.(m)??0,z);
  };
  let count=0;
  for(let from=START;from<END;from+=PITCH){
    const to=Math.min(from+PITCH,END), a=at(from), b=at(to);
    const breadth=a.distanceTo(b);
    axis.subVectors(b,a).normalize();
    cross.crossVectors(up,axis).normalize();
    normal.crossVectors(axis,cross).normalize();
    orient.makeBasis(cross,normal,axis);
    const start=count;
    for(const [y,h,depth,tint] of [[1.16,.23,.39,'#aabdc8'],[.84,.17,.21,'#5f788b']] as const){
      point.copy(a).lerp(b,.5).addScaledVector(normal,y);
      const rail=colorBox(depth,h,breadth+.065,tint);
      rows.push(rail.applyMatrix4(orient).translate(point.x,point.y,point.z));
      count+=rail.attributes.position.count;
    }
    const post=at((from+to)/2);
    const support=colorBox(.24,1.38,.28,'#495963').translate(post.x,post.y+.52,post.z);
    rows.push(support);count+=support.attributes.position.count;
    segments.push({from,to,start,end:count});
  }
  const geometry=mergeGeometries(rows)!;
  for(const row of rows)row.dispose();
  return {geometry,segments};
}

export function createAuroraLakeRail(scene:THREE.Scene) {
  let mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  let old:ClassicRoad|undefined;
  const dispose=()=>{
    if(mesh){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=undefined;}
    old=undefined;
  };
  return {
    update(route:ClassicRoad,distance:number,quality:VfxQuality,finite:boolean,origin:THREE.Vector3) {
      if(!finite||quality==='low'||!route.elevation){dispose();return;}
      const visible=distance>=0&&distance<END+160;
      if(visible&&(!mesh||old!==route)){
        dispose();
        mesh=new THREE.Mesh(createAuroraLakeRailGeometry(route).geometry,
          new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.09}));
        mesh.name=AURORA_LAKE_RAIL_NAME;
        scene.add(mesh);
        old=route;
      }
      if(mesh){
        mesh.visible=visible;
        if(visible)mesh.position.copy(origin);
      }
    },
    hide(){if(mesh)mesh.visible=false;}, dispose,
  };
}

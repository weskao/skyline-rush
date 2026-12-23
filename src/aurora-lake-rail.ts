import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {ClassicRoad} from './classic-road-routes.ts';
import type {VfxQuality} from './vfx-settings.ts';

const START=68, END=1982, PITCH=28, LATERAL=13.34;
type RailRun=readonly [from:number,to:number,side:1|-1];
export const AURORA_BEND_RAIL_RUNS=[ [2004,2184,1], [2460,2652,-1], [3144,3312,-1] ] as const satisfies readonly RailRun[];
const BEND_NEAR=AURORA_BEND_RAIL_RUNS[0][0]-240, BEND_FAR=AURORA_BEND_RAIL_RUNS[2][1]+160;
export const AURORA_LAKE_RAIL_NAME='Aurora lake-facing steel guardrail';

export function colorBox(w:number,h:number,d:number,tint:string) {
  const g=new THREE.BoxGeometry(w,h,d), c=new THREE.Color(tint);
  const rgb=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  g.clearGroups();
  return g;
}

function buildAuroraRailGeometry(route:ClassicRoad,runs:readonly RailRun[]) {
  const rows:THREE.BufferGeometry[]=[];
  const segments:{from:number;to:number;start:number;end:number}[]=[];
  const up=new THREE.Vector3(0,1,0), axis=new THREE.Vector3(), cross=new THREE.Vector3(), normal=new THREE.Vector3();
  const orient=new THREE.Matrix4(), point=new THREE.Vector3();
  const at=(m:number,side:1|-1)=>{
    const [x,z]=route.point(m,side*LATERAL);
    return new THREE.Vector3(x,route.elevation?.(m)??0,z);
  };
  let count=0;
  for(const [begin,end,side] of runs)for(let from=begin;from<end;from+=PITCH){
    const to=Math.min(from+PITCH,end), a=at(from,side), b=at(to,side);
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
    const post=at((from+to)/2,side);
    const support=colorBox(.24,1.38,.28,'#495963').translate(post.x,post.y+.52,post.z);
    rows.push(support);count+=support.attributes.position.count;
    segments.push({from,to,start,end:count});
  }
  const geometry=mergeGeometries(rows)!;
  for(const row of rows)row.dispose();
  return {geometry,segments};
}

export const createAuroraLakeRailGeometry=(route:ClassicRoad)=>buildAuroraRailGeometry(route,[[START,END,1]]);
export const createAuroraBendRailGeometry=(route:ClassicRoad)=>buildAuroraRailGeometry(route,AURORA_BEND_RAIL_RUNS);

export function createAuroraLakeRail(scene:THREE.Scene) {
  let mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  let old:ClassicRoad|undefined, lakeIndices=0, lakeEnabled=false, bendEnabled=false;
  const frustum=new THREE.Frustum(), projection=new THREE.Matrix4(), bound=new THREE.Sphere();
  const dispose=()=>{
    if(mesh){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=undefined;}
    old=undefined;
  };
  return {
    update(route:ClassicRoad,distance:number,quality:VfxQuality,finite:boolean,origin:THREE.Vector3) {
      if(!finite||quality==='low'||!route.elevation){dispose();return;}
      const lake=distance>=0&&distance<END+160, bend=distance>=BEND_NEAR&&distance<BEND_FAR;
      const visible=lake||bend;
      lakeEnabled=lake;bendEnabled=bend;
      if(visible&&(!mesh||old!==route)){
        dispose();
        const shore=createAuroraLakeRailGeometry(route).geometry, bends=createAuroraBendRailGeometry(route).geometry;
        lakeIndices=shore.index!.count;
        const geometry=mergeGeometries([shore,bends])!;
        shore.computeBoundingSphere();bends.computeBoundingSphere();
        const shoreBounds=shore.boundingSphere!, bendBounds=bends.boundingSphere!;
        shore.dispose();bends.dispose();
        mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.09}));
        const batch=mesh;
        batch.onBeforeRender=(_renderer,_scene,camera)=>{
          // The merged buffer's shared bound can be visible even when an entire rail run is behind the camera.
          frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
            camera.coordinateSystem,camera.reversedDepth);
          const a=lakeEnabled&&frustum.intersectsSphere(bound.copy(shoreBounds).applyMatrix4(batch.matrixWorld));
          const b=bendEnabled&&frustum.intersectsSphere(bound.copy(bendBounds).applyMatrix4(batch.matrixWorld));
          const first=a?0:b?lakeIndices:0, end=b?geometry.index!.count:a?lakeIndices:0;
          geometry.setDrawRange(first,end-first);
        };
        mesh.name=AURORA_LAKE_RAIL_NAME;
        scene.add(mesh);
        old=route;
      }
      if(mesh){
        mesh.visible=visible;
        if(visible){
          const first=lake?0:lakeIndices, last=bend?mesh.geometry.index!.count:lakeIndices;
          mesh.geometry.setDrawRange(first,last-first);
          mesh.position.copy(origin);
        }
      }
    },
    hide(){if(mesh)mesh.visible=false;}, dispose,
  };
}

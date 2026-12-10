import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trackFrame } from './track-paths.ts';

const RANGES = [[260,840],[1380,2070],[2470,3320]] as const;
const OFFSET = -24.5;
let shared: THREE.BufferGeometry | undefined;

function shellGeometry() {
  if(shared)return shared;
  const pieces: THREE.BoxGeometry[]=[];
  const add=(x:number,y:number,width:number,height:number,span:number,tint:string,z=0,angle=0)=>{
    const part=new THREE.BoxGeometry(width,height,span).rotateZ(angle).translate(x,y,z);
    const color=new THREE.Color(tint), count=part.attributes.position.count;
    const rgb=new Float32Array(count*3);
    for(let i=0;i<count;i++)color.toArray(rgb,i*3);
    part.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    pieces.push(part);
  };
  add(-.9,.55,11.4,2.5,1,'#4e5368');
  add(-2.3,8.2,8.3,16.4,1,'#404557');
  add(1.5,14.3,5.4,8,.94,'#75788d');
  add(2.42,10.4,4.7,.65,.94,'#9997ab',0,-.27);
  add(3.85,6.45,.6,4.1,.65,'#2c3147');
  add(4.21,6.9,.12,.42,.51,'#e0b698');
  add(2.3,12.7,.55,2.2,.07,'#a7a4ba',-.4);
  add(2.3,16.05,5.8,.16,.92,'#b79ce9');
  shared=mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  return shared;
}

/** Stream independent stretches of side wall; gaps retain views of the exterior. */
export function createCosmicStationShell(start:number,end:number,low:boolean,material:THREE.MeshStandardMaterial) {
  const step=low?28:19;
  const spans=RANGES.flatMap(([a,b])=>{
    const from=Math.max(start,a),to=Math.min(end,b);
    if(to<=from)return [];
    return Array.from({length:Math.ceil((to-from)/step)},(_,i)=>[from+i*step,Math.min(to,from+(i+1)*step)] as const);
  });
  if(!spans.length)return null;
  const hull=new THREE.InstancedMesh(shellGeometry(),material,spans.length);
  const matrix=new THREE.Matrix4(), scaled=new THREE.Matrix4();
  const left=new THREE.Vector3(), right=new THREE.Vector3(), up=new THREE.Vector3(), back=new THREE.Vector3(), y=new THREE.Vector3(0,1,0);
  const center=new THREE.Vector3();
  const at=(s:number,out:THREE.Vector3)=>{
    const f=trackFrame('cosmic',s,true);
    out.set(f.point.x+f.right[0]*OFFSET,f.point.y+f.right[1]*OFFSET,f.point.z+f.right[2]*OFFSET);
  };
  spans.forEach(([from,to],i)=>{
    at(from,left);at(to,back);
    center.addVectors(left,back).multiplyScalar(.5);
    back.sub(left);
    scaled.makeScale(1,1,back.length()+.03);
    back.normalize().negate();
    right.crossVectors(y,back).normalize();
    up.crossVectors(back,right).normalize();
    hull.setMatrixAt(i,matrix.makeBasis(right,up,back).multiply(scaled).setPosition(center));
  });
  hull.name='Cosmic orbital station outer shell';
  hull.instanceMatrix.needsUpdate=true;
  hull.computeBoundingSphere();
  const chunk=new THREE.Group();
  chunk.name='Cosmic station shell';
  chunk.add(hull);
  return chunk;
}

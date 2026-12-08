import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trackFrame } from './track-paths.ts';

const GATE_STATIONS = [9630,10250];
let gateGeometry: THREE.BufferGeometry | undefined;

function geometry(){
  if (gateGeometry) return gateGeometry;
  const pieces: THREE.BoxGeometry[]=[];
  const add=(x:number,y:number,z:number,w:number,h:number,d:number,tint:string,angle=0)=>{
    const part=new THREE.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z);
    const color=new THREE.Color(tint),count=part.getAttribute('position').count;
    const tints=new Float32Array(count*3);
    for(let i=0;i<count;i++)color.toArray(tints,i*3);
    part.setAttribute('color',new THREE.BufferAttribute(tints,3));
    pieces.push(part);
  };
  for(const side of [-1,1]){
    add(side*22,10.9,0,5.7,22.4,8,'#414658');
    add(side*22,.85,0,7.4,1.7,9,'#77788d');
    add(side*22,10,4.07,2.9,11.1,.32,'#585973');
    add(side*19,12.8,3.8,.22,7.3,.30,'#e2ab75');
    add(side*18.5,21.8,0,9.6,4.0,7.6,'#68657d',side*-.53);
  }
  add(0,24.7,0,44,4.2,8.1,'#555971');
  add(0,27.15,0,35,.85,8.1,'#8b879d');
  for(const x of [-13,0,13])add(x,22.52,0,5.4,.23,3.4,'#edc49b');
  gateGeometry=mergeGeometries(pieces);
  pieces.forEach(piece=>piece.dispose());
  return gateGeometry;
}

/** Visual docking structures only. The crossmember is above the 12 m flight
 * ceiling, and the legs stand beyond the full runway and its curbs. */
export function createCosmicDockingGates(start:number,end:number,material:THREE.MeshStandardMaterial) {
  const stations=GATE_STATIONS.filter(s=>s>=start&&s<end);
  if(!stations.length)return null;
  const gates=new THREE.InstancedMesh(geometry(),material,stations.length);
  const matrix=new THREE.Matrix4(), right=new THREE.Vector3(), up=new THREE.Vector3(), forward=new THREE.Vector3();
  for(const [i,s] of stations.entries()){
    const frame=trackFrame('cosmic',s,true);
    const {x,y,z}=frame.point;
    matrix.makeBasis(right.fromArray(frame.right),up.fromArray(frame.up),forward.fromArray(frame.forward).negate());
    gates.setMatrixAt(i,matrix.setPosition(x,y,z));
  }
  gates.name='Cosmic docking bay frames';
  gates.instanceMatrix.needsUpdate=true;
  gates.computeBoundingSphere();
  return gates;
}

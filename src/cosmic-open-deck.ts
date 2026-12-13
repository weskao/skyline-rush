import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trackFrame } from './track-paths.ts';

// Retain the three original pitch anchors; never bridge the 7.250–7.700 km window.
const SPANS=[[5536,6480],[6480,7250],[7760,8520]] as const;
const PITCH=53, OUTBOARD=27;
let shared:THREE.BufferGeometry|undefined;

function supportModule() {
  if(shared)return shared;
  const parts:THREE.BoxGeometry[]=[];
  function beam(x:number,y:number,w:number,h:number,d:number,hex:number,angle=0){
    const geo=new THREE.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,0);
    const tint=new THREE.Color(hex), colors=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)tint.toArray(colors,i);
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(geo);
  }
  // Open mounting frame underneath the outside wing, with two short conduits.
  beam(-2.4,-5.2,1.25,7.4,4.1,0x444961);
  beam(.1,-4.8,.9,6.9,3.7,0x6e7890,-.64);
  beam(-.4,-1.62,7.8,1.32,6.4,0x555d78);
  beam(-2.4,-.9,.58,.63,22,0x95a5b3);
  beam(-.3,-.8,.48,.59,20,0x6a7493);
  beam(2.51,-1.05,.38,.36,3.8,0xc7a17d);
  beam(9.45,-1.94,12.2,.64,2.4,0x545870); // inner end meets the deck underside
  shared=mergeGeometries(parts);
  parts.forEach(p=>p.dispose());
  return shared;
}

/** Sparse exterior hardware, outside the flying/collision corridor. */
export function createCosmicOpenDeck(start:number,end:number,material:THREE.MeshStandardMaterial) {
  const sites:number[]=[];
  for(const [first,last] of SPANS){
    for(let s=first+Math.max(0,Math.ceil((start-first)/PITCH))*PITCH;s<Math.min(last,end);s+=PITCH)sites.push(s);
  }
  if(!sites.length)return null;
  const beam=new THREE.InstancedMesh(supportModule(),material,sites.length);
  const x=new THREE.Vector3(),y=new THREE.Vector3(),z=new THREE.Vector3(),matrix=new THREE.Matrix4();
  for(const [i,s] of sites.entries()){
    const f=trackFrame('cosmic',s,true);
    x.fromArray(f.right);y.fromArray(f.up);z.fromArray(f.forward).negate();
    matrix.makeBasis(x,y,z).setPosition(f.point.x-x.x*OUTBOARD,f.point.y-x.y*OUTBOARD,f.point.z-x.z*OUTBOARD);
    beam.setMatrixAt(i,matrix);
  }
  beam.name='Cosmic open deck service spine';
  beam.userData.stationMetres=sites;
  beam.instanceMatrix.needsUpdate=true;
  beam.computeBoundingSphere();
  const group=new THREE.Group();
  group.name='Cosmic open deck support bay';
  group.add(beam);
  return group;
}

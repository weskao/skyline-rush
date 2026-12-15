import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCosmicOpenDeck } from './cosmic-open-deck.ts';
import { createCosmicStationShell } from './cosmic-station-shell.ts';
import { createCosmicDockingGates } from './cosmic-docking-gates.ts';
import { createCosmicGantryPlatform } from './cosmic-gantry-platform.ts';
import { trackFrame } from './track-paths.ts';

const FROM=8520, TAIL=11640, OFFSET=13.6;
const geometries: { plain?: THREE.BufferGeometry; stepped?: THREE.BufferGeometry } = {};

/** Finite races (every graphics tier, so tiers share one prototype) add the docking board's stepped, notched plinth
 * under each panel. The plinth is 90% of a span, so a joint shows every span. */
function railGeometry(stepped: boolean) {
  const key=stepped?'stepped':'plain';
  const cached=geometries[key];
  if(cached)return cached;
  const elements: THREE.BoxGeometry[] = [];
  const add=(x: number,y: number,w: number,h: number,d: number, tint: string)=>{
    const box=new THREE.BoxGeometry(w,h,d).translate(x,y,0);
    const color=new THREE.Color(tint);
    const count=box.getAttribute('position').count;
    const rgb=new Float32Array(count*3);
    for(let i=0;i<count;i++)color.toArray(rgb,i*3);
    box.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    elements.push(box);
  };
  // Opaque panels on both faces keep the station legible from above or below.
  add(0,.36,1.36,.83,1,'#40455c');
  add(0,.80,1.57,.13,1,'#8b8498');
  add(-.705,.47,.09,.24,.38,'#d2a9ff');
  add(.705,.47,.09,.24,.38,'#d2a9ff');
  if(stepped){
    add(0,.05,1.8,.22,.9,'#2c3042');
    add(0,.19,1.6,.06,.9,'#5d5f74');
  }
  const geometry=mergeGeometries(elements);
  for(const box of elements)box.dispose();
  geometries[key]=geometry;
  return geometry;
}

export function createCosmicDockingRail(start: number, end: number, low: boolean,
  material: THREE.MeshStandardMaterial, finiteDetails=true) {
  const from=Math.max(start,FROM), to=Math.min(end,TAIL);
  const shell=to<=from?(createCosmicStationShell(start,end,low,material,finiteDetails) ??
    (low||!finiteDetails?null:(createCosmicGantryPlatform(start,end,material)??createCosmicOpenDeck(start,end,material)))):null;
  if(to<=from&&!shell)return null;
  material.vertexColors=true;
  material.emissive.set('#7d64ad');
  material.emissiveIntensity=.14;
  if(shell)return shell;
  const size=low?20:12;
  const spans=Math.ceil((to-from)/size);
  const rail=new THREE.InstancedMesh(railGeometry(finiteDetails),material,spans*2);
  const dims=new THREE.Matrix4(), transform=new THREE.Matrix4();
  const dir=new THREE.Vector3(), up=new THREE.Vector3(), across=new THREE.Vector3();
  const a=new THREE.Vector3(),b=new THREE.Vector3(),origin=new THREE.Vector3(),y=new THREE.Vector3(0,1,0);
  const place=(s: number,side: number,out: THREE.Vector3)=>{
    const f=trackFrame('cosmic',s,true);
    out.set(f.point.x + f.right[0]*OFFSET*side,
      f.point.y + f.right[1]*OFFSET*side,
      f.point.z + f.right[2]*OFFSET*side);
  };
  let pos=0;
  for(const side of [-1,1])for(let i=0;i<spans;i++){
    place(from+i*size,side,a);
    place(Math.min(to,from+(i+1)*size),side,b);
    dir.subVectors(b,a);
    dims.makeScale(1,1,dir.length()+.026);
    dir.normalize();
    across.crossVectors(y,dir).normalize();
    up.crossVectors(dir,across).normalize();
    origin.addVectors(a,b).multiplyScalar(.5);
    rail.setMatrixAt(pos++,transform.makeBasis(across,up,dir).multiply(dims).setPosition(origin));
  }
  rail.name='Cosmic docking runway guard rails';
  rail.userData.batchCount=pos;
  rail.instanceMatrix.needsUpdate=true;
  rail.computeBoundingSphere();
  const root=new THREE.Group();
  root.name='Cosmic docking runout';
  root.add(rail);
  const gate=createCosmicDockingGates(from,to,material,finiteDetails&&!low);
  if(gate)root.add(gate);
  return root;
}

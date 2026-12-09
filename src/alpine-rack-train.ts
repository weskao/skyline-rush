import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trackFrame } from './track-paths.ts';
import { alpineRackHeight, alpineRackPoint } from './alpine-rack-bed.ts';
import { ALPINE_RACK_PORTALS } from './alpine-rack-portals.ts';

const [start, end] = ALPINE_RACK_PORTALS;
const CENTRE = 24.075, RAIL_TOP = .36, SPEED = 10.5, SPACING = 16;
const CYCLE = end.back - start.back + 138;
const atRail = (s: number) => alpineRackPoint(s,CENTRE,alpineRackHeight(s)+RAIL_TOP);

// One absolute timetable. A longer off-screen interval keeps the wrap hidden.
export function alpineTrainHead(time: number, reducedMotion: boolean): number {
  if (reducedMotion) return 3940;
  const seconds = Number.isFinite(time) ? Math.max(0,time) : 0;
  return start.back - 63 + ((274 + seconds * SPEED) % CYCLE);
}

function makeCar(): THREE.BufferGeometry {
  const parts: THREE.BoxGeometry[] = [];
  const part=(w:number,h:number,l:number,x:number,y:number,z:number,hex:number)=>{
    const g=new THREE.BoxGeometry(w,h,l).translate(x,y,z);
    const c=new THREE.Color(hex), rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)rgb.set([c.r,c.g,c.b],i);
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    parts.push(g);
  };
  part(2.43,.42,13.7,0,.31,0,0x2b2625);
  part(2.59,2.20,13.6,0,1.59,0,0x993c35);
  part(2.72,.25,13.45,0,2.75,0,0x583b39);
  for(const side of [-1,1]){
    part(.035,.27,13.2,side*1.308,1.67,0,0xd8bf96);
    part(.042,.71,10.9,side*1.313,2.19,0,0x364653);
    for(const z of [-4.3,-2.55,-.8,.95,2.7,4.45]){
      part(.048,.76,.14,side*1.316,2.19,z,0x8d4139);
    }
    for(const z of [-4.65,4.65])part(.28,.50,1.66,side*1.425,.25,z,0x272a2a);
    part(2.39,.59,.045,0,2.28,side*6.82,0x363c46);
  }
  const shape=mergeGeometries(parts);
  for(const g of parts)g.dispose();
  if(!shape)throw new Error('Incompatible Alpine railway car geometry');
  return shape;
}

export function createAlpineRackTrain(parent: THREE.Group) {
  const root = new THREE.Group();
  root.name = 'Alpine rack railway train';
  root.visible = false;
  parent.add(root);
  const geometry = makeCar();
  const material = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.13});
  const cars = new THREE.InstancedMesh(geometry,material,3);
  cars.name = 'Alpine rack cars · shared batch';
  cars.count = 0;
  cars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cars.frustumCulled = false; // coarse course-distance and both portal faces cull below
  root.add(cars);
  const matrix = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(),
    z = new THREE.Vector3(), ahead = new THREE.Vector3(), position = new THREE.Vector3();
  let lastHead=NaN, disposed=false, parked=false;
  return {
    root,
    update(distance:number,time:number,reducedMotion:boolean):void{
      if(disposed)return;
      if(parked){parent.add(root);parked=false;}
      const head=alpineTrainHead(time,reducedMotion);
      const near=Number.isFinite(distance) && Math.abs(head-distance)<930;
      if(!near || head===lastHead){root.visible=near && cars.count>0;return;}
      let active=0;
      for(let i=0;i<3;i++){
        const s=head-i*SPACING;
        // All car ends still fit inside the dark portal chambers at both cutoffs.
        if(s<start.front-19||s>end.front+19)continue;
        z.fromArray(atRail(s-.65)).sub(ahead.fromArray(atRail(s+.65))).normalize();
        x.fromArray(trackFrame('alpine',s,true).right).addScaledVector(z,-x.dot(z)).normalize();
        y.crossVectors(z,x);
        matrix.makeBasis(x,y,z).setPosition(position.fromArray(atRail(s)));
        cars.setMatrixAt(active++,matrix);
      }
      cars.count=active;
      cars.instanceMatrix.needsUpdate=true;
      root.visible=active>0;
      lastHead=head;
    },
    park():void{
      if(disposed||parked)return;
      parked=true;
      root.visible=false;
      root.removeFromParent(); // hidden descendants would still be visited by shader warmup
      cars.dispose();
      geometry.dispose();
    },
    dispose():void{
      if(disposed)return;
      disposed=true;
      if(!parked){
        root.removeFromParent();
        cars.dispose();
        geometry.dispose();
      }
      material.dispose();
    },
  };
}

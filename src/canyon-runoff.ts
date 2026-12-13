import * as THREE from 'three';
import type { ClassicRoad } from './classic-road-routes.ts';
import { CLASSIC_CURB } from './classic-road-render.ts';
import { putInstance } from './geometry.ts';

export const CANYON_RUNOFF_FIRST=5226, CANYON_RUNOFF_STEP=120, CANYON_RUNOFF_COUNT=20;
const LAST=CANYON_RUNOFF_FIRST+(CANYON_RUNOFF_COUNT-1)*CANYON_RUNOFF_STEP;
const PROFILE=[[0,-.12,.39],[.9,-.26,.45],[2.8,-.84,.56],[5.5,-2.12,.7]] as const;
const CUT=[[.20,-.17], [.17,.42], [.025,.35], [-.12,0]] as const;
const STONE=['#71685b','#aa9682','#8e7c66','#645c4f','#554d40','#6d6357','#93806c','#766653'];

/** One downhill trough with exposed flanks and a dark floor, repeated outside the hairpin kerb. */
export function createCanyonRunoffGeometry(){
  const pos:number[]=[],rgb:number[]=[],faces:number[]=[];
  const tint=new THREE.Color();
  const add=(x:number,y:number,z:number,color:string)=>{
    const i=pos.length/3;tint.set(color);
    pos.push(x,y,z);rgb.push(tint.r,tint.g,tint.b);return i;
  };
  for(const [row,[x,y,w]] of PROFILE.entries()){
    const cut=[...CUT.map(([z,h])=>[z,h]),...CUT.slice().reverse().map(([z,h])=>[z,h])];
    for(const [i,[dz,above]] of cut.entries()){
      const s=i<4?-1:1, a=add(x,y+above,s*(w+dz),STONE[i]!);
      if(row>0&&i>0)faces.push(a-9,a-1,a-8,a-8,a-1,a);
    }
  }
  // The two footings go beneath the outlet instead of leaving it hanging above the ravine.
  for(const s of [-1,1]){
    const a=add(2.8,-.98,.73*s,'#7d6a56'),b=add(5.5,-2.28,.92*s,'#847460');
    const c=add(3.4,-6.6,.56*s,'#654f41'),d=add(5.4,-7.2,.72*s,'#665646');
    faces.push(a,b,c,b,d,c);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

export function createCanyonRunoff(scene:THREE.Scene) {
  let mesh:THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  let cached:ClassicRoad|undefined;
  return {
    update(route:ClassicRoad,distance:number,origin:THREE.Vector3):void{
      const elevation=route.elevation;
      if(!elevation||distance<CANYON_RUNOFF_FIRST-480||distance>LAST+150){this.hide();return;}
      if(!mesh){
        mesh=new THREE.InstancedMesh(createCanyonRunoffGeometry(),
          new THREE.MeshStandardMaterial({vertexColors:true,roughness:.97,side:THREE.DoubleSide,flatShading:true}), CANYON_RUNOFF_COUNT);
        mesh.name='Canyon hairpin runoff outlets';
        mesh.frustumCulled=false;
        scene.add(mesh);
      }
      mesh.position.copy(origin);mesh.visible=true;
      if(cached===route)return;
      cached=route;
      for(let i=0;i<CANYON_RUNOFF_COUNT;i++){
        const s=CANYON_RUNOFF_FIRST+i*CANYON_RUNOFF_STEP;
        const bend=route.heading(s+12)-route.heading(s-12);
        const side=Math.abs(bend)>.002 ? -Math.sign(bend) : i%2 ? -1 : 1;
        const [x,z]=route.point(s, side*(CLASSIC_CURB.lateral+.56));
        putInstance(mesh,i,x,elevation(s)+.13,z,1,1,1,-route.heading(s)+(side<0?Math.PI:0));
      }
      mesh.instanceMatrix.needsUpdate=true;
    },
    hide():void { if(mesh)mesh.visible=false; },
    dispose():void {
      if(!mesh)return;
      mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
      mesh=undefined;cached=undefined;
    },
  };
}

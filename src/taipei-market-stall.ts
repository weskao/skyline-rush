import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type ExistingSlot = {kind:string;distance:number;slot:number};
export function isTaipeiMarketSlot<T extends ExistingSlot>(id:string,item:T,solid:(item:T)=>boolean) {
  return id==='taipei' && item.distance>=5330 && item.distance<6580 && item.slot<=1
    && (item.kind==='shop'||item.kind==='arcade') && !solid(item);
}

let shared:THREE.BufferGeometry | undefined;

function geometry() {
  if(shared)return shared;
  const parts:THREE.BufferGeometry[]=[];
  function paint(g:THREE.BufferGeometry,tint:string){
    const color=new THREE.Color(tint), count=g.getAttribute('position').count;
    const data=new Float32Array(count*3);
    for(let i=0;i<count;i++)color.toArray(data,i*3);
    g.setAttribute('color',new THREE.BufferAttribute(data,3));
    g.deleteAttribute('uv');g.clearGroups();parts.push(g);
  }
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,tint:string,tilt=0) =>
    paint(new THREE.BoxGeometry(w,h,d).rotateZ(tilt).translate(x,y,z),tint);
  const lantern=new THREE.LatheGeometry([
    new THREE.Vector2(0,-.68),new THREE.Vector2(.34,-.59),new THREE.Vector2(.52,-.24),
    new THREE.Vector2(.52,.36),new THREE.Vector2(.28,.61),new THREE.Vector2(0,.68),
  ],8);
  box(0,1.04,0,1.2,2.08,10.9,'#503d36');
  box(0,2.18,0,8.62,.37,12.2,'#aa7858');
  for(const side of [-1,1]){
    for(const z of [-5.6,0,5.6])box(side*3.79,2.67,z,.30,5.34,.30,'#6e4a37');
    box(side*2.53,5.3,0,5.36,.26,12.85,side<0?'#a54339':'#b65040',side*-.24);
    box(side*4.63,4.75,0,.28,.48,12.85,'#d8a575');
    for(const z of [-4.05,4.05]){
      box(side*3.91,5.04,z,.19,.32,.19,'#715041');
      paint(lantern.clone().translate(side*4.7,4.36,z),'#ff9650');
      box(side*4.7,3.65,z,.12,.45,.12,'#af593d');
      box(side*2.12,2.71,z,2.24,.76,2.28,'#a6644e');
      box(side*2.12,3.1,z,1.65,.16,1.83,'#d1af72');
    }
  }
  lantern.dispose();
  shared=mergeGeometries(parts);
  parts.forEach(p=>p.dispose());
  return shared;
}

/** The awnings and amber lanterns share one indexed asset on both river-facing and inland kerbs. */
export function taipeiMarketStall(material:THREE.MeshStandardMaterial) {
  if(!material.userData.taipeiMarket){
    material.userData.taipeiMarket=true;
    material.customProgramCacheKey=()=> 'taipei-market-stall-lantern-v1';
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        float lantern = smoothstep(0.72, 0.99, vColor.r) * (1.0-smoothstep(0.15,0.23,vColor.b));
        totalEmissiveRadiance += lantern * vec3(0.31,0.10,0.018);
        #endif
      `);
    };
  }
  const mesh=new THREE.Mesh(geometry(),material);
  mesh.name='Taipei timber stalls with amber lanterns';
  return mesh;
}

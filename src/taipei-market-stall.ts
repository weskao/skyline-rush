import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type ExistingSlot = {kind:string;distance:number;slot:number};
export function isTaipeiMarketSlot<T extends ExistingSlot>(id:string,item:T,solid:(item:T)=>boolean) {
  return id==='taipei' && item.distance>=4900 && item.distance<6580 && item.slot<=1
    && (item.kind==='shop'||item.kind==='arcade') && !solid(item);
}

// Two paired-camera occluders on the temple side; replace only non-solid
// frontages, preserving each old footprint anchor, scale and pavement slot.
function isTaipeiTempleLowFrontage<T extends ExistingSlot & {side:number}>(item:T,solid:(item:T)=>boolean){
  if(item.side!==-1)return false;
  return ((item.kind==='arcade'&&item.slot===3&&item.distance>=5010&&item.distance<5020)||
    (item.kind==='shop'&&item.slot===2&&item.distance>=5110&&item.distance<5120))&&!solid(item);
}

export function useTaipeiTempleLowFrontages<T extends ExistingSlot & {side:number}>(items:T[],solid:(item:T)=>boolean){
  return items.map(item=>isTaipeiTempleLowFrontage(item,solid)?{...item,kind:'market-stall'}:item);
}

// Fill the two photographed approach rows without replacing the intervening
// trees, lamps or larger arcade at the far end. Anchors are absolute metres.
const MARKET_APPROACH_SLOTS = new Map<number, number>([
  [5021,1], [5118,1], [5136,-1], [5233,1], [5349,-1], [5495,1], [5506,-1],
]);

// The reference turns the two generic blue shelters and the neighboring
// storefront gaps into warm frontage. Keep the actual roadside anchors.
const MARKET_ENTRANCE_INFILL = new Map<number, readonly [number, string]>([
  [5176,[-1,'bus-stop']], [5293,[1,'bus-stop']], [5357,[1,'arcade']], [5384,[-1,'shop']],
]);

export function useTaipeiMarketApproach<T extends ExistingSlot & {side:number}>(items:T[],solid:(item:T)=>boolean){
  return items.map(item=>{
    const station=Math.round(item.distance), infill=MARKET_ENTRANCE_INFILL.get(station);
    const oldFrontage=MARKET_APPROACH_SLOTS.get(station)===item.side&&(item.kind==='shop'||item.kind==='arcade');
    const entrance=infill?.[0]===item.side&&infill[1]===item.kind;
    return (oldFrontage||entrance)&&!solid(item)?{...item,kind:'market-stall'}:item;
  });
}

let shared:THREE.BufferGeometry | undefined;

function geometry() {
  if(shared)return shared;
  const parts:THREE.BufferGeometry[]=[];
  type Tint=(x:number,y:number,z:number,up:number)=>THREE.Color;
  const sample=new THREE.Color();
  function paint(g:THREE.BufferGeometry,tint:string|Tint){
    const points=g.getAttribute('position'), normal=g.getAttribute('normal'), count=points.count;
    const data=new Float32Array(count*3);
    if(typeof tint==='string'){
      sample.set(tint);
      for(let i=0;i<count;i++)sample.toArray(data,i*3);
    }else{
      for(let i=0;i<count;i++)tint(points.getX(i),points.getY(i),points.getZ(i),normal.getY(i)).toArray(data,i*3);
    }
    g.setAttribute('color',new THREE.BufferAttribute(data,3));
    g.deleteAttribute('uv');g.clearGroups();parts.push(g);
  }
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,tint:string|Tint,tilt=0) =>
    paint(new THREE.BoxGeometry(w,h,d).rotateZ(tilt).translate(x,y,z),tint);
  const wine=new THREE.Color('#823128'), terracotta=new THREE.Color('#ab4937');
  const sunFaded=new THREE.Color('#ba694d'), clothShadow=new THREE.Color('#552b26');
  const binding=new THREE.Color('#c6965e'), valanceRed=new THREE.Color('#843f31');
  const paperGold=new THREE.Color('#ffb449'), paperRed=new THREE.Color('#ba4524'), paperRib=new THREE.Color('#df6829');
  // Bake the material contrast into the old indexed canopy and lantern vertices. No extra material or texture.
  const cloth=(side:number):Tint=>(x,_y,z,up)=>{
    if(up<-.4)return clothShadow;
    const fade=THREE.MathUtils.smoothstep(Math.abs(x),.25,5.1)*(.68+.19*z/6.425);
    return sample.copy(side<0?wine:terracotta).lerp(sunFaded,fade);
  };
  const valance:Tint=(_x,y)=>sample.copy(valanceRed).lerp(binding,THREE.MathUtils.smoothstep(y,4.51,4.99));
  const paper=(cx:number,cz:number):Tint=>(x,y,z)=>{
    const cap=THREE.MathUtils.smoothstep(Math.abs(y-4.36),.29,.68);
    const dx=x-cx,dz=z-cz;
    const rib=dx*dx+dz*dz>.001 ? .5-.5*Math.cos(4*Math.atan2(dx,dz)) : 0;
    return sample.copy(paperGold).lerp(paperRib,rib*.36).lerp(paperRed,cap);
  };
  const lantern=new THREE.LatheGeometry([
    new THREE.Vector2(0,-.68),new THREE.Vector2(.34,-.59),new THREE.Vector2(.52,-.24),
    new THREE.Vector2(.52,.36),new THREE.Vector2(.28,.61),new THREE.Vector2(0,.68),
  ],8);
  box(0,1.04,0,1.2,2.08,10.9,'#503d36');
  box(0,2.18,0,8.62,.37,12.2,'#aa7858');
  for(const side of [-1,1]){
    for(const z of [-5.6,0,5.6])box(side*3.79,2.67,z,.30,5.34,.30,'#6e4a37');
    box(side*2.53,5.3,0,5.36,.26,12.85,cloth(side),side*-.24);
    box(side*4.63,4.75,0,.28,.48,12.85,valance);
    for(const z of [-4.05,4.05]){
      box(side*3.91,5.04,z,.19,.32,.19,'#715041');
      paint(lantern.clone().translate(side*4.7,4.36,z),paper(side*4.7,z));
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

/** Reuse the market material on one recessed upper façade, behind the intact eave. */
export function createTaipeiMarketRearFrontage() {
  let variant:THREE.BufferGeometry | undefined;
  function apply(building:THREE.Group,id:string,tier:string,finite:boolean,item:ExistingSlot & {side:number}) {
    if(id!=='taipei'||!finite||tier==='low'||item.kind!=='market-stall'||item.side!==1||
      item.slot!==0||Math.round(item.distance)!==5053)return;
    const mesh=building.children[0];
    if(!(mesh instanceof THREE.Mesh))return;
    if(!variant){
      const parts:THREE.BufferGeometry[]=[];
      const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:string)=>{
        const g=new THREE.BoxGeometry(w,h,d).translate(x,y,z), rgb=new THREE.Color(color);
        const n=g.getAttribute('position').count, values=new Float32Array(n*3);
        for(let i=0;i<n;i++)rgb.toArray(values,i*3);
        g.setAttribute('color',new THREE.BufferAttribute(values,3));
        g.deleteAttribute('uv');g.clearGroups();parts.push(g);
      };
      box(7.85,4.9,0,5.36,9.76,11.3,'#99795e');
      box(7.67,10.38,0,5.72,.58,11.92,'#51433b');
      box(5.07,6.45,0,.43,.36,11.45,'#694d3f');
      box(5.03,8.21,0,.36,3.42,.43,'#624437');
      for(const z of [-2.73,2.73]){
        box(5.07,8.29,z,.28,2.43,3.45,'#d4aa6d');
        box(5.02,7.03,z,.38,.21,3.80,'#776050');
      }
      variant=mergeGeometries([mesh.geometry,...parts])??undefined;
      for(const part of parts)part.dispose();
    }
    if(variant)mesh.geometry=variant;
  }
  return {apply,dispose(){variant?.dispose();variant=undefined;}};
}

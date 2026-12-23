import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gableRelief } from './taipei-gable-relief.ts';

type Slot = {side:number;distance:number;kind:string;offset?:number;size?:number};

export function useTaipeiHeritageArcades<T extends Slot>(plan:T[],solid:(item:T)=>boolean){
  return plan.map(item=>{
    const gateWest=item.side===-1&&item.distance>=1820&&item.distance<2700;
    const officeEast=item.side===1&&item.distance>=1010&&item.distance<1660;
    // Beyond the boost underpass the street is in view again. Keep the
    // existing shop footprints rather than building behind the tunnel wall.
    // The shared model's furthest street-facing edge is inside 8.3 m.
    const setback=(item.offset??0)-8.3*(item.size??1);
    const openStreet=item.distance>=3780&&item.distance<4380&&setback>15.7;
    return (gateWest||officeEast||openStreet) && (item.kind==='arcade'||item.kind==='shop') && !solid(item)
      ? {...item,kind:'heritage-arcade'} : item;
  });
}

let shared:THREE.BufferGeometry|undefined, gateWarmth:THREE.BufferGeometry|undefined;
function heritageGeometry(){
  if(shared)return shared;
  const parts:THREE.BufferGeometry[]=[];
  const backPanels:[number,number][]=[];let count=0;
  const sand='#bba58c', stone='#a48970', ridge='#e0c4a0', dark='#4a3b38';
  function add(g:THREE.BufferGeometry,tint:string){
    const part=g.index?g.toNonIndexed():g;
    if(g!==part)g.dispose();
    part.deleteAttribute('uv');
    part.clearGroups();
    const c=new THREE.Color(tint), rgb=new Float32Array(part.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
    part.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    if(tint===dark)backPanels.push([count,part.attributes.position.count]);
    count+=part.attributes.position.count;
    parts.push(part);
  }
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,tint:string)=>
    add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),tint);
  box(0,10.7,-2.3,18.8,21.4,11.1,sand);
  box(0,.52,4.5,18.9,1.04,7.4,stone);
  box(0,8.1,5.7,18.9,.53,5.05,ridge);
  box(0,21.55,-2.1,19.3,.91,12.2,stone);
  box(0,9.18,3.68,18.5,.37,.85,ridge);
  for(const x of [-9,-3,3,9]){
    box(x,3.8,7.35,.87,7.6,1.41,stone);
    box(x,.64,7.35,1.17,1.28,1.6,sand);
  }
  for(const x of [-6,0,6]){
    const arch=new THREE.Shape();
    for(const direction of [1,-1])for(let i=0;i<=9;i++){
      const a=(direction>0?i:9-i)*Math.PI/9, r=direction>0?2.66:2.13;
      const px=x+Math.cos(a)*r,py=5.03+Math.sin(a)*r;
      if(i===0&&direction>0)arch.moveTo(px,py);else arch.lineTo(px,py);
    }
    arch.closePath();
    add(new THREE.ExtrudeGeometry(arch,{depth:.38,bevelEnabled:false}).translate(0,0,7.52),ridge);
    box(x,3.2,3.48,4.2,5.3,.25,dark);
    box(x,4.9,7.1,.34,.61,.36,'#ffb650');
    for(const y of [12.4,17.3]){
      box(x,y,3.58,3.1,3.15,.43,stone);
      box(x,y,3.87,2.25,2.25,.25,y>15?'#68523f':'#c9935a');
      box(x,y-1.53,3.9,3.1,.36,.64,ridge);
    }
  }
  const gable=gableRelief({half:9.4,from:-7.85,to:3.25,rows:[4.6,12.4,17.3],bands:[8.1,15]});
  for(const slab of gable.trim)box(...slab,stone);
  gable.panes.forEach((pane,i)=>box(...pane,i%3?'#68523f':'#c9935a'));
  shared=mergeGeometries(parts).rotateY(Math.PI/2);
  shared.userData.backPanels=backPanels;
  parts.forEach(g=>g.dispose());
  return shared;
}

/** The left-hand front turns toward the street and shares one vertex-coloured draw. */
export function taipeiHeritageArcade(material:THREE.MeshStandardMaterial){
  return new THREE.Mesh(heritageGeometry(),material);
}

/** Static lantern bounce on the existing recessed panels west of Cheng-en Gate.
 * Share the base position and normal buffers; this one placement needs only
 * one additional (cached) color attribute, not a light or a draw. */
export function applyTaipeiGateArcadeWarmth(group:THREE.Group,item:Slot){
  if(item.kind!=='heritage-arcade'||item.side!==-1||Math.round(item.distance)!==1997)return;
  const source=heritageGeometry();
  const mesh=group.children.find(o=>o instanceof THREE.Mesh&&o.geometry===source) as THREE.Mesh|undefined;
  if(!mesh)return;
  if(!gateWarmth){
    const colors=source.attributes.color.clone(), height=source.attributes.position;
    const lamp=new THREE.Color('#ad7545'), local=new THREE.Color();
    for(const [from,length] of source.userData.backPanels as [number,number][])
      for(let i=from;i<from+length;i++){
        local.setRGB(colors.getX(i),colors.getY(i),colors.getZ(i));
        const halo=THREE.MathUtils.smoothstep(height.getY(i),.55,5.65);
        local.lerp(lamp,.05+.32*halo);
        colors.setXYZ(i,local.r,local.g,local.b);
      }
    gateWarmth=new THREE.BufferGeometry();
    for(const [name,attribute] of Object.entries(source.attributes))
      gateWarmth.setAttribute(name,name==='color'?colors:attribute);
    gateWarmth.setIndex(source.index);
  }
  mesh.geometry=gateWarmth;
}

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CANYON_GAP } from './track-profile-road.ts';
import type { ClassicRoad } from './classic-road-routes.ts';
import { applyCanyonRockPatina, canyonRockDetail } from './canyon-rock-patina.ts';
import type { VfxQuality } from './vfx-settings.ts';
import { appendCanyonRavine, canyonRavineFrame, CANYON_RAVINE_CENTER, hideCanyonRavine, showCanyonRavine, type CanyonBackdrop } from './canyon-ravine.ts';

const FACE=11.94;
export const CANYON_BRIDGE_SPAN_METRES = 96;
const CONCRETE=['#9f8168','#ae8d72','#997a65','#b39378'];
const DEEP='#806750', CAP='#bc9b7d', STEEL='#6b4332', OLD_STEEL='#54362b', WEATHERED_JOINT='#5e493e';
const ASPHALT_EDGE='#57504a', SLAB_CORE='#a78a70', SLAB_SHADE='#6a5443', SLAB_COLUMNS=10;
const UP=new THREE.Vector3(0,1,0);
const PIER_DAMP=new THREE.Color('#4c4541'), PIER_MINERAL=new THREE.Color('#a06c47');
const FASCIA_DAMP=new THREE.Color('#6e4939'), FASCIA_ABRASION=new THREE.Color('#ceb294');

function buildBridge(route: ClassicRoad, elevation:(s:number)=>number, ravine: ReturnType<typeof canyonRavineFrame>) {
  const xyz: number[] = [], colors: number[] = [], tris: number[] = [];
  const fasciaJointSpans: {from:number,to:number,station:number,side:number}[] = [];
  const pierBodySpans: {from:number;to:number;station:number}[] = [];
  const fasciaPatinaSpans: {from:number;to:number}[] = [];
  const fractureFaces: {vertex:number; landing:boolean}[] = [];
  const tint=new THREE.Color(), pose=new THREE.Object3D(), point=new THREE.Vector3();
  const unitBox=new THREE.BoxGeometry(1,1,1);
  // One color per box and flat shading: eight shared corners draw the same as 24.
  const plainBox=mergeVertices(new THREE.BoxGeometry(1,1,1).deleteAttribute('normal').deleteAttribute('uv'));
  const emit=(p: THREE.Vector3)=>{xyz.push(p.x,p.y,p.z);colors.push(tint.r,tint.g,tint.b);};
  const at=(station:number,lane:number,dy:number)=>{
    const [x,z]=route.point(station,lane);
    return new THREE.Vector3(x,elevation(station)+dy,z);
  };
  const quad=(a:number,b:number,c:number,d:number,lane:number)=>{
    if(lane>0)tris.push(a,c,b,b,c,d);
    else tris.push(a,b,c,b,d,c);
  };
  const panel=(s0:number,s1:number,lane:number,top:number,bottom:number,color:string)=>{
    const i=xyz.length/3;
    // The broad face holds wet streaks on its lower edge and brighter,
    // abraded concrete at the lip, using its four original vertices.
    for(const y of [top,bottom]) for(const s of [s0,s1]) {
      const streak=.5+.5*Math.sin(s*.38+lane*.47);
      tint.set(color).lerp(y===top?FASCIA_ABRASION:FASCIA_DAMP,
        y===top?.10+.14*streak:.32+.36*streak);
      emit(at(s,lane,y));
    }
    quad(i,i+1,i+2,i+3,lane);
    fasciaPatinaSpans.push({from:i,to:i+4});
  };
  const weatheredPanel=(s0:number,s1:number,lane:number,color:string)=>{
    const mid=(s0+s1)/2, side=Math.sign(lane), lean=.61*side;
    const columns=[
      [s0,s0,lane,0], [mid-.22,mid-.22+lean,lane,0],
      [mid-.09,mid-.09+lean,lane-side*.115,1],
      [mid+.08,mid+.08+lean,lane-side*.115,1],
      [mid+.19,mid+.19+lean,lane,0], [s1,s1,lane,0],
    ];
    const first=xyz.length/3;
    for(const [top,bottom,across,dark] of columns){
      tint.set(dark ? WEATHERED_JOINT : color);
      emit(at(top,across,-.18));emit(at(bottom,across,-2.25));
    }
    for(let j=0;j<columns.length-1;j++){
      const i=first+2*j;
      quad(i,i+2,i+1,i+3,lane);
    }
    fasciaJointSpans.push({from:first+2,to:first+10,station:mid,side});
  };
  const box=(s:number,lane:number,dy:number,width:number,height:number,depth:number,color:string,pier=false,breakToward=0,fractureToward=0)=>{
    pose.position.copy(at(s,lane,dy));
    pose.quaternion.setFromAxisAngle(UP,-route.heading(s));
    pose.scale.set(width,height,depth);
    pose.updateMatrix();
    tint.set(color);
    const start=xyz.length/3, shape=pier||fractureToward?unitBox:plainBox;
    const pos=shape.getAttribute('position'), normal=shape.getAttribute('normal'), ix=shape.index!;
    for(let j=0;j<pos.count;j++){
      point.fromBufferAttribute(pos,j);
      if (fractureToward && normal.getZ(j) === fractureToward) fractureFaces.push({vertex:start+j,landing:fractureToward===1});
      if(pier){
        // Duplicate face corners get the same stain from the same local point.
        const h=point.y+.5;
        const iron=h*(.22+.18*Math.sin(s*.23+point.x*4.1-point.z*2.9));
        const damp=(1-h)*(.57+.16*Math.sin(s*.13+point.x*2.8+point.z*4.1));
        tint.set(color).lerp(PIER_MINERAL,iron).lerp(PIER_DAMP,damp);
      }
      // Tilt the existing rod's loose end down without changing its flight-envelope footprint.
      const tip = breakToward ? .5 + breakToward*point.z : 0;
      point.applyMatrix4(pose.matrix);
      point.y -= tip * (.48 + .07 * Math.abs(lane)% .2);
      emit(point);
    }
    if(pier)pierBodySpans.push({from:start,to:xyz.length/3,station:s});
    for(let j=0;j<ix.count;j++)tris.push(start+ix.getX(j));
  };
  // The torn end of the slab: worn asphalt, a ragged concrete core, then shade down to the masonry.
  const tornEdge=(end:number,direction:number)=>{
    const first=xyz.length/3;
    for(let j=0;j<SLAB_COLUMNS;j++){
      const lane=FACE*(2*j/(SLAB_COLUMNS-1)-1), bite=(j*7%4)/3;
      for(const [inset,drop,color] of [[0,.02,ASPHALT_EDGE],[.1+.3*bite,.3+.16*bite,SLAB_CORE],[1.2,1.75,SLAB_SHADE]] as const){
        tint.set(color);
        emit(at(end+direction*inset,lane,-drop));
      }
    }
    for(let j=0;j<SLAB_COLUMNS-1;j++)for(let r=0;r<2;r++){
      const i=first+3*j+r;
      quad(i,i+3,i+1,i+4,direction);
    }
  };
  for(const [end,direction] of [[CANYON_GAP.from,-1],[CANYON_GAP.to,1]] as const){
    const limit=end+direction*CANYON_BRIDGE_SPAN_METRES;
    const [first,last]=direction<0?[limit,end]:[end,limit];
    for(let s=first;s<last;s+=12){
      const to=Math.min(last,s+12);
      const color=CONCRETE[Math.floor(s/12)%CONCRETE.length]!;
      for(const side of [-FACE,FACE]){
        if(Math.round((s-first)/12)%4===1)weatheredPanel(s,to,side,color);
        else panel(s,to,side,-.18,-2.25,color);
      }
    }
    // The continuous bottom trim shares its columns across all eight panels.
    // Reuse the freed vertex budget for the weathered inset in the upper face.
    for(const side of [-FACE,FACE]){
      const lane=side-.035*Math.sign(side);
      tint.set(DEEP);
      for(let s=first;;s=Math.min(last,s+12)){
        emit(at(s,lane,-2.27));emit(at(s,lane,-2.73));
        if(s>first){
          const i=xyz.length/3-4;
          quad(i,i+2,i+1,i+3,lane);
        }
        if(s===last)break;
      }
    }
    for(const [offset,height] of [[25,91],[70,89]] as const){
      const s=end+direction*offset;
      box(s,0,-3.25,20.4,2.2,7.7,CAP);
      box(s,0,-4.8-height/2,8.8,height,6.3,DEEP,true);
      box(s,0,-height-7,11.1,5.1,8.1,CONCRETE[0]!);
    }
    tornEdge(end,direction);
    // Ragged masonry stops on the broken end. Rods hang at most a metre into the
    // gap and stay below the deck: no fake surface in the actual flight volume.
    for(let i=0;i<9;i++){
      const lane=(i-4)*2.6;
      const s=end+direction*(1.3+(i*7%4)*.24);
      const near=-1.26-(i%3)*.22;
      box(s,lane,near,2.55,1.65-(i%3)*.13,2.08,CONCRETE[i%4]!,false,0,direction);
      box(end+direction*.3,lane+.55,i%2?-.8:-1.5,.1,.1,2.4,STEEL,false,direction);
      if(i!==4)box(end+direction*(.42-(i%3)*.12),lane-.6,i%2?-1.62:-.86,.085,.085,2.5,OLD_STEEL,false,direction);
    }
  }
  unitBox.dispose();
  plainBox.dispose();
  const bridgeStructuralVertices=xyz.length/3;
  appendCanyonRavine(ravine,xyz,colors,tris);
  const geometry=new THREE.BufferGeometry();
  geometry.userData.bridgeStructuralVertices=bridgeStructuralVertices;
  geometry.userData.fasciaJointSpans=fasciaJointSpans;
  geometry.userData.pierBodySpans=pierBodySpans;
  geometry.userData.fasciaPatinaSpans=fasciaPatinaSpans;
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('atlasPatinaMask',new THREE.Uint8BufferAttribute(
    new Uint8Array(xyz.length/3).fill(1,bridgeStructuralVertices),1));
  const fractureMask = new Uint8Array(xyz.length/3);
  // Values label the two existing fracture directions in the same byte.
  for (const {vertex,landing} of fractureFaces) fractureMask[vertex] = landing ? 2 : 1;
  geometry.setAttribute('atlasFractureFace',new THREE.Uint8BufferAttribute(fractureMask,1));
  geometry.setIndex(tris);
  geometry.computeVertexNormals();
  return geometry;
}

/** Purely visual fascia; only the existing road owns contact and jump logic. */
export function createCanyonBridgeScenery(scene: THREE.Scene, backdrop?: CanyonBackdrop) {
  let mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  let cached: ClassicRoad | undefined;
  let ravine: ReturnType<typeof canyonRavineFrame> | undefined;
  const sandstone = { value:0 };
  const hide=()=>{
    if(!mesh?.visible)return;
    mesh.visible=false;
    if(backdrop)hideCanyonRavine(backdrop);
  };
  return {
    update(route: ClassicRoad,distance:number,origin:THREE.Vector3,quality: VfxQuality = 'low'){
      if(!route.elevation || distance<CANYON_GAP.from-1050 || distance>CANYON_GAP.to+710){hide();return;}
      sandstone.value=canyonRockDetail(quality);
      if(!ravine||route!==cached)ravine=canyonRavineFrame(route,route.elevation(CANYON_RAVINE_CENTER));
      if(!mesh){
        const material=new THREE.MeshStandardMaterial({
          vertexColors:true,roughness:.95,flatShading:true,
        });
        applyCanyonRockPatina(material,sandstone,true);
        mesh=new THREE.Mesh(buildBridge(route,route.elevation.bind(route),ravine),material);
        mesh.name='Canyon broken bridge structure';
        scene.add(mesh);
      }else if(route!==cached){
        mesh.geometry.dispose();
        mesh.geometry=buildBridge(route,route.elevation.bind(route),ravine);
      }
      cached=route;
      mesh.position.copy(origin);
      mesh.visible=true;
      if(backdrop)showCanyonRavine(backdrop,ravine,origin);
    },
    hide,
    dispose(){
      if(!mesh)return;
      hide();
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh=undefined;
      cached=undefined;
    },
  };
}

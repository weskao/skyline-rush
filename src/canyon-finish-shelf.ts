import * as THREE from 'three';
import type { ClassicRoad } from './classic-road-routes.ts';

export const CANYON_SHELF_FROM=7550, CANYON_SHELF_TO=10220;
const SIDE=[
  [13.13,-.38,0x8f654b],[16.25,-.47,0xa77b59],[23,-1.17,0xaa7557],
  [32,-2.95,0x95664e],[46,-5.13,0x9a7058],[59,-7.25,0x9c785d],
] as const;

function canyonShelfCoverage(s:number){
  const smooth=THREE.MathUtils.smoothstep;
  return smooth(s,CANYON_SHELF_FROM,7770)*(1-smooth(s,10060,CANYON_SHELF_TO));
}
export function canyonFinishFloorDrop(id:string,preset:string,endless:boolean,quality:string,s:number){
  return id==='canyon'&&preset==='track'&&!endless&&quality!=='low'&&Number.isFinite(s)
    ? 27*canyonShelfCoverage(s) : 0;
}

export function createCanyonFinishShelfGeometry(route:ClassicRoad, elevation:(s:number)=>number,extended=true){
  const p:number[]=[], rgb:number[]=[], faces:number[]=[], tint=new THREE.Color();
  const count=Math.ceil((CANYON_SHELF_TO-CANYON_SHELF_FROM)/15), n=SIDE.length;
  for(let row=0;row<=count;row++){
    const s=CANYON_SHELF_FROM+(CANYON_SHELF_TO-CANYON_SHELF_FROM)*row/count;
    const noise=Math.sin(s*.072)*.21+Math.cos(s*.132)*.15;
    const echo=Math.cos(s*.153)*.06;
    const reach=extended?canyonShelfCoverage(s):0;
    for(const [column,[lane,drop,color]] of SIDE.entries()){
      const outside=Math.max(0,column-3);
      const [x,z]=route.point(s,lane+noise*column+reach*outside*outside*(14.5+noise*2.4));
      p.push(x,elevation(s)+drop+noise*column*.26-reach*outside*outside*(5.3+noise*1.45),z);
      tint.setHex(color).multiplyScalar(.94+echo+(column>1 ? noise*.22 : 0));
      rgb.push(tint.r,tint.g,tint.b);
      if(row>0&&column>0){
        const i=row*n+column;
        faces.push(i-n-1,i-1,i-n,i-n,i-1,i);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

/** A world-anchored apron beneath the outside rail; the road owns all collision. */
export function createCanyonFinishShelf(scene:THREE.Scene) {
  let mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined, previous:ClassicRoad|undefined;
  let previousDetail:boolean|undefined;
  const hide=()=>{if(mesh)mesh.visible=false;};
  return {
    update(route:ClassicRoad,distance:number,origin:THREE.Vector3,detail=true){
      const elevation=route.elevation;
      if(!elevation||distance<CANYON_SHELF_FROM-900||distance>CANYON_SHELF_TO+60){hide();return;}
      if(!mesh){
        mesh=new THREE.Mesh(createCanyonFinishShelfGeometry(route,elevation,detail),
          new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,side:THREE.DoubleSide,flatShading:true}));
        mesh.name='Canyon finish · outer shelf';
        scene.add(mesh);
      }else if(route!==previous||detail!==previousDetail){
        mesh.geometry.dispose();mesh.geometry=createCanyonFinishShelfGeometry(route,elevation,detail);
      }
      previous=route;previousDetail=detail;
      mesh.position.copy(origin);mesh.visible=true;
    },
    hide,
    dispose(){
      if(!mesh)return;
      mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();
      mesh=undefined;previous=undefined;
    },
  };
}

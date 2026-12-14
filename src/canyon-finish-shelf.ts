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

/** Off-road sculpting only; keep earlier shelves and the finish/runout transition intact. */
export function canyonFinishCliffWeight(s:number):number {
  const smooth=THREE.MathUtils.smoothstep;
  return Number.isFinite(s) ? smooth(s,7920,8200)*(1-smooth(s,9660,9830)) : 0;
}

const retint=[new THREE.Color('#86604f'),new THREE.Color('#655247')] as const;
const shelfNoise=(s:number)=>Math.sin(s*.072)*.21+Math.cos(s*.132)*.15;
function wallEdge(s:number, column:number, lane:number, y:number, detail:number, noise:number){
  if(column<4||!detail)return [lane,y] as const;
  const width=column===4 ? 43.5+1.9*Math.sin(s*.046)+noise*2.3 : lane;
  const floor=column===4 ? -27.3+1.2*Math.sin(s*.032)+noise*.53 : -32.62+noise*.45;
  return [THREE.MathUtils.lerp(lane,width,detail),THREE.MathUtils.lerp(y,floor,detail)] as const;
}

/** Draw-only local contact under the already-rendered outboard rock groups. */
export function canyonFinishCliffSeatDelta(s:number,lane:number,lowestVertex:number):number {
  const detail=canyonFinishCliffWeight(s);
  if(!detail||lane<31||!Number.isFinite(lowestVertex))return 0;
  const noise=shelfNoise(s),reach=canyonShelfCoverage(s);
  let previousLane=0, previousY=0;
  for(let column=3;column<SIDE.length;column++){
    const [x,y]=SIDE[column]!, outer=(column-3)**2, [xAnchor,yAnchor]=wallEdge(s,column,
      x+noise*column+reach*outer*(14.5+noise*2.4),y+noise*column*.26-reach*outer*(5.3+noise*1.45),
      detail,noise);
    if(column>3&&lane>=previousLane&&lane<=xAnchor){
      const support=THREE.MathUtils.lerp(previousY,yAnchor,(lane-previousLane)/(xAnchor-previousLane));
      return Math.min(0,support-lowestVertex-.84)*detail;
    }
    previousLane=xAnchor;previousY=yAnchor;
  }
  return 0;
}

export function createCanyonFinishShelfGeometry(route:ClassicRoad, elevation:(s:number)=>number,extended=true){
  const p:number[]=[], rgb:number[]=[], faces:number[]=[], tint=new THREE.Color();
  const count=Math.ceil((CANYON_SHELF_TO-CANYON_SHELF_FROM)/15), n=SIDE.length;
  for(let row=0;row<=count;row++){
    const s=CANYON_SHELF_FROM+(CANYON_SHELF_TO-CANYON_SHELF_FROM)*row/count;
    const noise=shelfNoise(s);
    const echo=Math.cos(s*.153)*.06;
    const reach=extended?canyonShelfCoverage(s):0;
    const detail=extended?canyonFinishCliffWeight(s):0;
    for(const [column,[lane,drop,color]] of SIDE.entries()){
      const outside=Math.max(0,column-3);
      const oldLane=lane+noise*column+reach*outside*outside*(14.5+noise*2.4);
      const oldY=elevation(s)+drop+noise*column*.26-reach*outside*outside*(5.3+noise*1.45);
      const moved=detail>0&&column>3;
      const [xAnchor,yAnchor]=moved?wallEdge(s,column,oldLane,oldY-elevation(s),detail,noise):[oldLane,oldY];
      const [x,z]=route.point(s,xAnchor);
      p.push(x,moved?elevation(s)+yAnchor:yAnchor,z);
      tint.setHex(color);
      if(moved)tint.lerp(retint[column-4]!,detail*(.8+.17*Math.sin(s*.132+column)));
      tint.multiplyScalar(.94+echo+(column>1 ? noise*.22 : 0));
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

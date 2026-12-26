import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, type Group } from 'three';
import { trackFrame } from './track-paths.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createTaipeiOfficeParkLandGeometry, createTaipeiOfficePavedLandGeometry, TAIPEI_OFFICE_PARK_FROM, TAIPEI_OFFICE_PARK_TO } from './taipei-daylight-ground.ts';

// Leave room between the existing bus stops, the largest banyan, and street furniture.
export const TAIPEI_OFFICE_PLANTERS = [
  [1169,1180],[1192,1211],[1230,1239],[1289,1303],[1320,1334],[1352,1363],
  [1374,1382],[1401,1415],[1450,1476],[1530,1540],[1566,1583],[1610,1627],[1640,1651],
] as const;
export const TAIPEI_GATE_PLANTERS = [
  [1910,1925],[1942,1957],[1962,1978],[1993,2010],[2023,2041],
  [2049,2068],[2094,2110],[2122,2131],[2142,2154],
] as const;
// The hedge row on the land side of the river street; the river's own rail stands on the other side.
export const TAIPEI_RIVER_PLANTERS = [
  [7330,7346],[7374,7386],[7430,7446],[7491,7507],[7545,7561],[7589,7605],[7633,7649],[7677,7693],[7735,7751],
  [7782,7798],[7826,7842],[7881,7897],[7925,7941],[7973,7989],[8021,8037],[8087,8103],[8143,8159],[8187,8203],
  [8234,8250],[8278,8290],[8318,8334],[8381,8397],[8425,8441],[8482,8498],[8526,8542],[8598,8614],[8642,8658],
  [8686,8702],[8742,8758],[8787,8803],[8835,8851],[8879,8895],[8931,8947],[8975,8991],[9019,9035],[9063,9079],
  [9107,9123],[9151,9163],[9191,9207],[9235,9251],[9288,9299],[9345,9361],[9389,9405],[9433,9449],[9477,9493],
] as const;
const STONE=new Color('#9b8f78'), GATE_STONE=new Color('#969078'), GREEN=new Color('#39543a'), FRESH=new Color('#587445');
const GUARD_YELLOW=new Color('#dba42f'), GUARD_BLACK=new Color('#24241f'), GUARD_STRIPED_TO=2000;
type Corner=readonly [s:number,x:number,y:number];

/** The concrete guard on the road side of one planter; along the bend at the gate it carries slanted warning paint. */
function plazaGuard(from:number,to:number,face:(tint:Color,shade:number,...corners:Corner[])=>void){
  const base=-.055, top=.92, near=16.2, lip=16.3, back=16.52;
  const panels=from<GUARD_STRIPED_TO?Math.round(to-from):1, width=(to-from)/panels, slant=panels>1?.45:0;
  for(let i=0;i<panels;i++){
    const a=from+i*width, b=a+width, tint=panels===1?GATE_STONE:i%2?GUARD_BLACK:GUARD_YELLOW;
    face(tint,.95,[a,near,base],[b,near,base],[Math.min(to,b+slant),lip,top],[i?a+slant:a,lip,top]);
  }
  face(GATE_STONE,1.1,[from,lip,top],[to,lip,top],[to,back,top],[from,back,top]);
  face(GATE_STONE,.75,[to,back,.4],[from,back,.4],[from,back,top],[to,back,top]);
  face(GATE_STONE,.82,[to,near,base],[to,back,base],[to,back,top],[to,lip,top]);
  face(GATE_STONE,.82,[from,back,base],[from,near,base],[from,lip,top],[from,back,top]);
}

function plantingGeometry(ranges:readonly (readonly [number,number])[],side:-1|1,stone:Color,guarded=false){
  const positions:number[]=[], colors:number[]=[], faces:number[]=[];
  const sections:{from:number;to:number;start:number;end:number}[]=[];
  const roadPoint=(s:number,x:number,y:number)=>{
    const f=trackFrame('taipei',s,true);
    return [f.point.x+side*f.right[0]*x+f.up[0]*y,
      f.point.y+side*f.right[1]*x+f.up[1]*y,f.point.z+side*f.right[2]*x+f.up[2]*y];
  };
  const add=(point:number[],tint:Color,factor:number)=>{
    positions.push(...point);colors.push(tint.r*factor,tint.g*factor,tint.b*factor);
    return positions.length/3-1;
  };
  const vertex=(s:number,x:number,y:number,tint:Color,factor=1)=>add(roadPoint(s,x,y),tint,factor);
  const quad=(a:number,b:number,c:number,d:number)=>faces.push(a,b,c,a,c,d);
  for (const [from,to] of ranges){
    const start=positions.length/3;
    // A low sandstone plinth and a bevel as a single small mesh section.
    for (const [lo,hi,y,shade] of [[16.25,18.5,-.055,.66],[16.34,18.41,.38,.88],[16.45,18.3,.5,1.1]] as const){
      for(const [s,x] of [[from,lo],[to,lo],[to,hi],[from,hi]] as const)vertex(s,x,y,stone,shade);
    }
    for(let level=0;level<2;level++)for(let j=0;j<4;j++){
      const a=start+level*4+j,b=start+level*4+(j+1)%4;
      quad(a,b,b+4,a+4);
    }
    quad(start+8,start+9,start+10,start+11);
    const count=Math.max(2,Math.ceil((to-from)/4.85));
    const width=(to-from)/count;
    for(let i=0;i<count;i++){
      const at=from+(i+.5)*width, base=positions.length/3;
      const tall=1.34+.12*(i%3)+.06*Math.sin(from);
      const tint=(i+from)%3===0?FRESH:GREEN;
      for(const [r,height,shade] of [[.82,.54,.65],[1,tall*.71,.9]] as const){
        for(let k=0;k<6;k++){
          const angle=k*Math.PI/3,iS=Math.cos(angle),iX=Math.sin(angle);
          vertex(at+iS*width*.58*r,17.43+iX*.88*r,height,tint,shade+.055*Math.cos(k*3));
        }
      }
      const crown=vertex(at+.11,17.39,tall,tint,1.17);
      for(let k=0;k<6;k++){
        const a=base+k,b=base+(k+1)%6;
        quad(a,b,b+6,a+6);
        faces.push(a+6,b+6,crown);
      }
    }
    // Straight between its two ends, like the planter behind it.
    if(guarded)plazaGuard(from,to,(tint,shade,...corners)=>{
      const [a,b,c,d]=corners.map(([s,x,y])=>{
        const far=roadPoint(to,x,y), t=(s-from)/(to-from);
        return add(roadPoint(from,x,y).map((v,i)=>v+(far[i]!-v)*t),tint,shade);
      });
      quad(a!,b!,c!,d!);
    });
    sections.push({from,to,start,end:positions.length/3});
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  if(side>0)for(let i=0;i<faces.length;i+=3)[faces[i+1],faces[i+2]]=[faces[i+2],faces[i+1]];
  geometry.setIndex(faces);geometry.computeVertexNormals();
  return {geometry,sections};
}

export function createTaipeiOfficePlantingGeometry(){
  const hedges=plantingGeometry(TAIPEI_OFFICE_PLANTERS,-1,STONE);
  const park=createTaipeiOfficeParkLandGeometry(), pavement=createTaipeiOfficePavedLandGeometry();
  const start=hedges.geometry.attributes.position!.count;
  const end=start+park.attributes.position!.count+pavement.attributes.position!.count;
  const geometry=mergeGeometries([hedges.geometry,park,pavement]);
  hedges.geometry.dispose();park.dispose();pavement.dispose();
  if(!geometry)throw Error('Office planting and terrain need matching vertex layouts');
  return {geometry,sections:[...hedges.sections,{from:TAIPEI_OFFICE_PARK_FROM,to:TAIPEI_OFFICE_PARK_TO,start,end}]};
}
export const createTaipeiGatePlantingGeometry=()=>plantingGeometry(TAIPEI_GATE_PLANTERS,1,GATE_STONE,true);
export const createTaipeiRiverPlantingGeometry=()=>plantingGeometry(TAIPEI_RIVER_PLANTERS,-1,GATE_STONE);

function roadsidePlanting(parent:Group,floatingOrigin:Group|undefined,near:number,far:number,
  name:string,create:()=>ReturnType<typeof plantingGeometry>){
  let batch:Mesh<BufferGeometry,MeshStandardMaterial>|undefined;
  const dispose=()=>{
    if(!batch)return;
    batch.removeFromParent();batch.geometry.dispose();batch.material.dispose();batch=undefined;
  };
  return {
    update(track:string,distance:number,quality:string,endless:boolean){
      if(track!=='taipei'||endless){dispose();return;}
      const visible=quality!=='low'&&distance>near&&distance<far;
      if(!batch&&visible){
        batch=new Mesh(create().geometry,
          new MeshStandardMaterial({vertexColors:true,roughness:.93}));
        batch.name=name;
        parent.add(batch);
      }
      if(batch){
        batch.visible=visible;
        if(visible&&floatingOrigin)batch.position.copy(floatingOrigin.position);
      }
    },dispose,
  };
}

export const createTaipeiOfficePlanting=(parent:Group,floatingOrigin?:Group)=>
  roadsidePlanting(parent,floatingOrigin,915,1740,'Taipei office sidewalk planting',createTaipeiOfficePlantingGeometry);
export const createTaipeiGatePlanting=(parent:Group,floatingOrigin?:Group)=>
  roadsidePlanting(parent,floatingOrigin,1750,2215,'Taipei gate east plaza planting',createTaipeiGatePlantingGeometry);
export const createTaipeiRiverPlanting=(parent:Group,floatingOrigin?:Group)=>
  roadsidePlanting(parent,floatingOrigin,6930,9620,'Taipei river street planting',createTaipeiRiverPlantingGeometry);

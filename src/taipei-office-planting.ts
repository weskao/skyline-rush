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
const STONE=new Color('#9b8f78'), GATE_STONE=new Color('#969078'), GREEN=new Color('#39543a'), FRESH=new Color('#587445');

function plantingGeometry(ranges:readonly (readonly [number,number])[],side:-1|1,stone:Color){
  const positions:number[]=[], colors:number[]=[], faces:number[]=[];
  const sections:{from:number;to:number;start:number;end:number}[]=[];
  const vertex=(s:number,x:number,y:number,tint:Color,factor=1)=>{
    const f=trackFrame('taipei',s,true), i=positions.length/3;
    positions.push(f.point.x+side*f.right[0]*x+f.up[0]*y,
      f.point.y+side*f.right[1]*x+f.up[1]*y,f.point.z+side*f.right[2]*x+f.up[2]*y);
    colors.push(tint.r*factor,tint.g*factor,tint.b*factor);
    return i;
  };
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
export const createTaipeiGatePlantingGeometry=()=>plantingGeometry(TAIPEI_GATE_PLANTERS,1,GATE_STONE);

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

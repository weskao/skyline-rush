import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, MathUtils, type Group } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gridApproachFrame, GRID_APPROACH_METRES } from './grid-road-approach.ts';
import { trackFrame } from './track-paths.ts';
import { createTaipeiMarketFlowerGeometry } from './taipei-market-flowers.ts';

const FROM=3745, TO=4535, STEP=20, INNER=18.66;
const strips=[
  [INNER,-.23,'#838782'], [30,-.20,'#777b72'], [47,-.33,'#666d59'],
  [63,-.46,'#666b62'], [89,-.68,'#636e6b'], [116,-1.02,'#536374'],
] as const;

export const TAIPEI_OFFICE_PARK_FROM=970, TAIPEI_OFFICE_PARK_TO=1695, TAIPEI_OFFICE_PARK_STEP=20;
const officePark=[
  [INNER,-.085,'#7d7e68'], [27,-.12,'#687357'], [44,-.21,'#61714f'],
  [68,-.36,'#52634c'], [96,-.52,'#566456'], [124,-.72,'#5d695e'],
] as const;

const officePaving=[
  [INNER,-.09,'#847b6d'], [29,-.13,'#777164'], [48,-.27,'#706f65'], [78,-.56,'#59686a'],
] as const;

const GATE_FROM=1775, GATE_TO=2820;
const gateStrips=[
  [INNER,-.18,'#867e73'], [30,-.18,'#80786b'], [48,-.24,'#766f61'],
  [76,-.38,'#69685f'], [104,-.60,'#58616b'],
] as const;

const MARKET_FROM=4835, MARKET_TO=6900;
const marketStrips=[
  [INNER,-.06,'#8c8173'], [31,-.06,'#81786b'], [46,-.095,'#726d61'],
  [66,-.165,'#52616c'],
] as const;

export const TAIPEI_RETURN_FROM=8870, TAIPEI_RETURN_TO=10340, TAIPEI_RETURN_STEP=36;
const returnLand=[
  [INNER,-.035,'#7c7c73'], [25,-.055,'#807866'], [34,-.14,'#696b57'],
  [49,-.27,'#5d6554'], [60,-.67,'#576358'],
] as const;

/** The parcels' tapered ends and the underpasses leave the horizon plane bare, so one land runs under the whole lap. */
const RIVER_FROM=7040; // the river quay owns the right side from here (taipei-riverbank.ts)
// Lower than every parcel, so an overlap has one clear winner.
const gapStrips=[
  [INNER,-.28,'#838782'], [47,-.38,'#6b7063'], [80,-.70,'#636e6b'], [118,-1.12,'#536374'],
] as const;

function createTaipeiGroundRibbon(from:number,to:number,step:number,rowsOfColor:
  readonly (readonly [number,number,string])[], taper:number,sides:readonly number[]=[-1,1],maxWidthAt:(s:number)=>number=()=>Infinity,fadeTo=to){
  const points:number[]=[], colors:number[]=[], indices:number[]=[];
  const swatches=rowsOfColor.map(([, ,color])=>new Color(color));
  const rows=Math.ceil((to-from)/step);
  for(const side of sides){
    for(let row=0;row<=rows;row++){
      const station=Math.min(to,from+row*step),start=trackFrame('taipei',station,true);
      const f=station<0?gridApproachFrame(start,station):start;
      const spread=.04+.96*MathUtils.smoothstep(Math.min(station-from,fadeTo-station),0,taper);
      const maxWidth=maxWidthAt(station);
      for(const [column,[width,y]] of rowsOfColor.entries()){
        const x=side*(INNER+(Math.min(width,maxWidth)-INNER)*spread);
        points.push(f.point.x+x*f.right[0]+y*f.up[0],f.point.y+x*f.right[1]+y*f.up[1],f.point.z+x*f.right[2]+y*f.up[2]);
        swatches[column]!.toArray(colors,colors.length);
        if(row&&column){
          const d=points.length/3-1,c=d-1,b=d-rowsOfColor.length,a=b-1;
          if(side>0)indices.push(a,b,c,b,d,c);
          else indices.push(a,c,b,b,c,d);
        }
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Ground behind the existing sidewalk in the open blocks, outside collision. */
export function createTaipeiDaylightGeometry(){
  return createTaipeiGroundRibbon(FROM,TO,STEP,strips,110);
}

/** City-park terrain meets the outside of the existing left sidewalk. */
export function createTaipeiOfficeParkLandGeometry(){
  return createTaipeiGroundRibbon(TAIPEI_OFFICE_PARK_FROM,TAIPEI_OFFICE_PARK_TO,TAIPEI_OFFICE_PARK_STEP,officePark,120,[-1]);
}

/** A low paved right-side toe grounds the existing civic shopfronts. */
export function createTaipeiOfficePavedLandGeometry(){
  return createTaipeiGroundRibbon(TAIPEI_OFFICE_PARK_FROM,TAIPEI_OFFICE_PARK_TO,TAIPEI_OFFICE_PARK_STEP,officePaving,120,[1]);
}

export function createTaipeiGateGeometry(){
  return createTaipeiGroundRibbon(GATE_FROM,GATE_TO,20,gateStrips,115);
}

export function createTaipeiMarketGeometry(){
  return createTaipeiGroundRibbon(MARKET_FROM,MARKET_TO,24,marketStrips,80,[-1,1],s=>MathUtils.lerp(66,49,MathUtils.smoothstep(s,6539,6683)));
}

/** The real river stays on the other side. Join the land frontage to the existing curb. */
export function createTaipeiReturnLandGeometry(){
  return createTaipeiGroundRibbon(TAIPEI_RETURN_FROM,TAIPEI_RETURN_TO,TAIPEI_RETURN_STEP,returnLand,110,[-1]);
}

function merged(parts:BufferGeometry[]){
  const whole=mergeGeometries(parts)!;
  for(const part of parts)part.dispose();
  return whole;
}

export function createTaipeiGapGeometry(){
  return merged([createTaipeiGroundRibbon(-GRID_APPROACH_METRES,TAIPEI_RETURN_TO,36,gapStrips,110,[-1]),
    createTaipeiGroundRibbon(-GRID_APPROACH_METRES,RIVER_FROM,36,gapStrips,110,[1],undefined,Infinity)]);
}

function createGround(parent:Group, name:string, from:number,to:number,make:()=>BufferGeometry,releaseHidden=false){
  let mesh:Mesh<BufferGeometry,MeshStandardMaterial>|undefined;
  const dispose=()=>{
    if(!mesh)return;
    mesh.visible=false;mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=undefined;
  };
  return {
    update(track:string,station:number,quality:string,endless:boolean){
      if(track!=='taipei'||endless){dispose();return;}
      const visible=quality!=='low'&&station>from-40&&station<to+120;
      if(!visible&&releaseHidden){dispose();return;}
      if(!mesh&&visible){
        mesh=new Mesh(make(),new MeshStandardMaterial({vertexColors:true,roughness:.95}));
        mesh.name=name;
        parent.add(mesh);
      }
      if(mesh)mesh.visible=visible;
    },
    dispose,
  };
}

export const createTaipeiDaylightGround=(parent:Group)=>createGround(parent,'Taipei daylight block ground',FROM,TO,createTaipeiDaylightGeometry);
export const createTaipeiGateGround=(parent:Group)=>createGround(parent,'Taipei gate plaza ground',GATE_FROM,GATE_TO,createTaipeiGateGeometry,true);
export const createTaipeiMarketGround=(parent:Group)=>createGround(parent,'Taipei temple market ground',MARKET_FROM,MARKET_TO,
  ()=>merged([createTaipeiMarketGeometry(),createTaipeiMarketFlowerGeometry().geometry]),true);
export const createTaipeiGapGround=(parent:Group)=>createGround(parent,'Taipei land between blocks',-GRID_APPROACH_METRES,TAIPEI_RETURN_TO,createTaipeiGapGeometry);

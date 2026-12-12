import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3, type InstancedMesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { frostbiteFrame } from './frostbite-race.ts';

const HAIRPINS=[4390,5350,5925,6990,7660,8900,9630];
const CORNERS=[[-1,-1],[1,-1],[1,1],[-1,1]] as const;
const PALETTE=['#203446','#4c6580','#182938','#384a5d'].map(hex=>new Color(hex));
type Anchor={station:number;position:[number,number,number];offset:number};
type Tile={position:number[];colors:number[];faces:number[];anchors:Anchor[]};

/** Join dark cast shoes to the selected existing cyan lights and snow-covered shoulders. */
export function buildFrostbiteShoulderAnchors(
  tileSize:number,reflectors:InstancedMesh,lateral:number,ground:(x:number,z:number,fallback:number)=>number,
):Map<string,BufferGeometry>{
  const matrix=new Matrix4();
  const spots=Array.from({length:reflectors.count},(_,i)=>{
    reflectors.getMatrixAt(i,matrix);
    return new Vector3().setFromMatrixPosition(matrix);
  });
  const tiles=new Map<string,Tile>(), centre=new Vector3(), target=new Vector3();
  for(const station of HAIRPINS){
    const {point,right,forward}=frostbiteFrame(station);
    centre.set(point.x,point.y+.45,point.z);
    for(const side of [-1,1]){
      target.set(centre.x+side*right[0]*lateral,centre.y,centre.z+side*right[2]*lateral);
      let nearest:Vector3|undefined,best=14*14;
      for(const spot of spots){
        const squared=spot.distanceToSquared(target);
        if(squared<best){nearest=spot;best=squared;}
      }
      if(!nearest)continue;
      const {x,y,z}=nearest;
      const key=Math.floor(x/tileSize)+','+Math.floor(z/tileSize);
      const pack=tiles.get(key)??{position:[],colors:[],faces:[],anchors:[]};
      tiles.set(key,pack);
      const start=pack.position.length/3;
      pack.anchors.push({station,position:[x,y,z],offset:start});
      const bed=ground(x,z,y), buried=Math.min(y-.98,bed-.18);
      // A broad bevelled foot below the narrow black housing, which overlaps the existing light by 2 cm.
      const profiles=[[.56,.63,buried],[.48,.54,y-.76],[.26,.29,y-.79],[.23,.25,y-.43]] as const;
      for(const [ring,[across,along,altitude]] of profiles.entries()){
        for(const [u,v] of CORNERS){
          pack.position.push(x+right[0]*across*u+forward[0]*along*v,altitude,z+right[2]*across*u+forward[2]*along*v);
          PALETTE[ring]!.toArray(pack.colors,pack.colors.length);
        }
      }
      for(const k of [start,start+8]){
        for(let i=0;i<4;i++){
          const a=k+i,b=k+(i+1)%4;
          pack.faces.push(a,b,b+4,a,b+4,a+4);
        }
        pack.faces.push(k+4,k+5,k+6,k+4,k+6,k+7);
      }
    }
  }
  return new Map([...tiles].map(([key,{position,colors,faces,anchors}])=>{
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(position,3));
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
    geometry.setAttribute('uv',new Float32BufferAttribute(new Float32Array(position.length/3*2),2));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    geometry.userData.shoulderAnchors=anchors;
    return [key,geometry];
  }));
}

export function bakeFrostbiteShoulderAnchors(terrain:BufferGeometry,anchors:BufferGeometry):BufferGeometry{
  const merged=mergeGeometries([terrain,anchors])!;
  merged.userData={...terrain.userData,...anchors.userData,shoulderAnchorStart:terrain.getAttribute('position').count};
  terrain.dispose();anchors.dispose();
  return merged;
}

import * as THREE from 'three';
import { stormlineKerbStation } from './stormline-kerb.ts';
import type { RoadSampler } from './stormline-scenery.ts';

const EDGES=new Set(['downcity-s','hairpin-east','hairpin-west','north-arterial']);
export const hasStormlineDeckParapet=(edgeId:string)=>EDGES.has(edgeId);
const section=[
  [.075,-.12,0x263542],
  [.075,.46,0x354c5d],
  [.075,.62,0x354c5d],
  [.075,.72,0x51889f],
  [.075,.84,0x576f7e],
  [.17,.99,0x7d93a0],
  [.44,.99,0x536975],
  [.55,.81,0x3e5160],
  [.55,-.12,0x24313e],
] as const;

// Keep bends, silhouette and shading. A row can only be removed if every
// column on both banks follows the same planar run to sub-millimetre precision.
function parapetRows(positions:number[],normals:ArrayLike<number>,segments:number){
  const stride=section.length*3, bank=(segments+1)*stride;
  const kept=[0];
  function run(first:number,last:number){
    let split=first, maxError=1;
    for(let row=first+1;row<last;row++){
      const blend=(row-first)/(last-first);
      let error=0;
      for(const side of [0,bank])for(let k=0;k<stride;k++){
        const a=side+first*stride+k,b=side+last*stride+k,n=side+row*stride+k;
        const p=positions[a]!+(positions[b]!-positions[a]!)*blend;
        const normal=normals[a]!+(normals[b]!-normals[a]!)*blend;
        error=Math.max(error,Math.abs(p-positions[n]!)/.00055,Math.abs(normal-normals[n]!)/.001);
      }
      if(error>maxError){maxError=error;split=row;}
    }
    if(split!==first){run(first,split);run(split,last);}
    else kept.push(last);
  }
  run(0,segments);
  return kept;
}

export function stormlineDeckParapetGeometry(id:string,from:number,to:number,width:number,sample:RoadSampler){
  const segments=Math.max(2,Math.ceil((to-from)/8));
  const positions:number[]=[], colors:number[]=[], indices:number[]=[];
  const palette=section.map(([, ,tint])=>new THREE.Color(tint));
  for(const side of [1,-1]){
    const start=positions.length/3;
    for(let i=0;i<=segments;i++){
      const {point,right,up}=sample(id,stormlineKerbStation(id,side,from+(to-from)*i/segments));
      for(const [column,[extra,height]] of section.entries()){
        const x=side*(width/2+extra);
        positions.push(point[0]+right[0]*x+up[0]*height,point[1]+right[1]*x+up[1]*height,
          point[2]+right[2]*x+up[2]*height);
        const {r,g,b}=palette[column]!;
        colors.push(r,g,b);
        if(i===0||column===0)continue;
        const p=start+(i-1)*section.length+column-1, n=p+section.length;
        if(side>0)indices.push(p,p+1,n,p+1,n+1,n);
        else indices.push(p,n,p+1,p+1,n,n+1);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const originalNormals=g.getAttribute('normal').array;
  const retained=parapetRows(positions,originalNormals,segments);
  if(retained.length===segments+1)return g;
  const compactPositions:number[]=[], compactColors:number[]=[], compactNormals:number[]=[], faces:number[]=[];
  const columns=section.length, stride=columns*3;
  for(const side of [0,1]){
    const start=compactPositions.length/3;
    for(const [i,row] of retained.entries()){
      const offset=(side*(segments+1)+row)*stride;
      compactPositions.push(...positions.slice(offset,offset+stride));
      compactColors.push(...colors.slice(offset,offset+stride));
      compactNormals.push(...originalNormals.slice(offset,offset+stride));
      if(i===0)continue;
      for(let column=0;column<columns-1;column++){
        const p=start+(i-1)*columns+column,n=p+columns;
        if(side===0)faces.push(p,p+1,n,p+1,n+1,n);
        else faces.push(p,n,p+1,p+1,n,n+1);
      }
    }
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(compactPositions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(compactColors,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(compactNormals,3));
  g.setIndex(faces);
  return g;
}

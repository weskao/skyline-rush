import * as THREE from 'three';
import type { RoadSampler } from './stormline-scenery.ts';

const EDGES=new Set(['downcity-s','hairpin-east']);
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

export function stormlineDeckParapetGeometry(id:string,from:number,to:number,width:number,sample:RoadSampler){
  const segments=Math.max(2,Math.ceil((to-from)/8));
  const positions:number[]=[], colors:number[]=[], indices:number[]=[];
  const palette=section.map(([, ,tint])=>new THREE.Color(tint));
  for(const side of [1,-1]){
    const start=positions.length/3;
    for(let i=0;i<=segments;i++){
      const {point,right,up}=sample(id,from+(to-from)*i/segments);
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
  return g;
}

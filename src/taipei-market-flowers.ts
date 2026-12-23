import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { trackFrame } from './track-paths.ts';
import { TAIPEI_MARKET_BARRIER_WINDOWS } from './taipei-market-barriers.ts';

const SPACING=8, LATERAL=15.72, SIDES=5;
const CLAY=new Color('#8a5a43'), LEAF=new Color('#4c6a3d'), FLOWERS=[new Color('#d9728a'),new Color('#e5975a'),new Color('#e8d3cb')];
// A stall post and a tree crown stand at the kerb here.
const TAKEN=[[5076,5086],[5438,5447]] as const;
// [radius, height, brightness, unevenness] of the pot, then of the leaves and the blossoms above the barrier.
const POT=[[.27,-.06,.7],[.38,.46,1.05]] as const, LEAVES=[[.32,.44,.62],[.5,1.27,1,.05]] as const,
  BLOSSOMS=[.4,1.52,1,.09] as const, FLOWER_TOP=1.68;

/** Flowering pots behind the festival barriers; merged into the market paving, so they add no draw. */
export function createTaipeiMarketFlowerGeometry(){
  const points:number[]=[], colors:number[]=[], indices:number[]=[], sections:{from:number;to:number;side:number;start:number;end:number}[]=[];
  for(const [from,to,side] of TAIPEI_MARKET_BARRIER_WINDOWS){
    const count=Math.round((to-from)/SPACING), start=points.length/3;
    for(let k=0;k<count;k++){
      const s=from+(k+.5)*(to-from)/count;
      if(TAKEN.some(([a,b])=>s>a&&s<b))continue;
      const f=trackFrame('taipei',s,true), size=.9+.2*((k*7)%5)/4;
      const add=(along:number,out:number,y:number,tint:Color,shade:number)=>{
        const x=side*(LATERAL+out);
        points.push(f.point.x+x*f.right[0]+along*f.forward[0]+y*f.up[0],f.point.y+x*f.right[1]+along*f.forward[1]+y*f.up[1],
          f.point.z+x*f.right[2]+along*f.forward[2]+y*f.up[2]);
        colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
      };
      const ring=([r,y,shade,uneven=0]:readonly [number,number,number,number?],tint:Color)=>{
        for(let i=0;i<SIDES;i++)add(Math.cos(i*Math.PI*2/SIDES+k)*r*size,Math.sin(i*Math.PI*2/SIDES+k)*r*size,
          (y+uneven*((i*3+k)%SIDES-2)/2)*size,tint,shade);
      };
      const quads=(low:number)=>{
        for(let i=0;i<SIDES;i++){
          const a=low+i,b=low+(i+1)%SIDES;
          if(side>0)indices.push(a,a+SIDES,b,b,a+SIDES,b+SIDES);
          else indices.push(a,b,a+SIDES,b,b+SIDES,a+SIDES);
        }
      };
      const base=points.length/3, flower=FLOWERS[k%FLOWERS.length]!;
      ring(POT[0],CLAY);ring(POT[1],CLAY);quads(base);
      ring(LEAVES[0],LEAF);ring(LEAVES[1],LEAF);ring(BLOSSOMS,flower);quads(base+2*SIDES);quads(base+3*SIDES);
      add(0,0,FLOWER_TOP*size,flower,1.15);
      for(let i=0;i<SIDES;i++){
        const a=base+4*SIDES+i,b=base+4*SIDES+(i+1)%SIDES,top=base+5*SIDES;
        if(side>0)indices.push(a,top,b);else indices.push(a,b,top);
      }
    }
    sections.push({from,to,side,start,end:points.length/3});
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return {geometry,sections};
}

import { BufferGeometry, Float32BufferAttribute, MathUtils, ShapeUtils, Vector2 } from 'three';
import { classicRoadRoute } from './classic-road-routes.ts';

const HALF_PLANE=3800;
const profile=[
  {from:490,to:900,step:10,settle:620,leave:780,
    bands:[13.2,16,23,36,47,56,65], heights:[0,0,-8,-20,-18,-9,0]},
  {from:825,to:1165,step:20,settle:880,leave:1110,
    bands:[124,129,136,150,170,195,222], heights:[0,2.8,11.4,16.5,19.3,11.8,0]},
] as const;
const route=classicRoadRoute('canyon');
const [x,z]=route.point(675);
export const CANYON_ENTRY_ANCHOR={x,y:route.elevation!(675),z};

/** One stitched original-floor draw: the near trough and a visible low far bank. */
export function createCanyonEntryValley(){
  const pts=[new Vector2(-HALF_PLANE,-HALF_PLANE),new Vector2(HALF_PLANE,-HALF_PLANE),
    new Vector2(HALF_PLANE,HALF_PLANE),new Vector2(-HALF_PLANE,HALF_PLANE)];
  const h=[0,0,0,0], ix:number[]=[], holes:Vector2[][]=[], boundary:number[]=[];
  const face=(a:number,b:number,c:number)=>{
    const p=pts[a]!,q=pts[b]!,r=pts[c]!;
    if((q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x)>0)ix.push(a,b,c);else ix.push(a,c,b);
  };
  for(const {from,to,step,settle,leave,bands,heights} of profile){
    const width=bands.length, rows=(to-from)/step+1, offset=pts.length;
    const at=(r:number,k:number)=>offset+r*width+k;
    for(let i=0;i<rows;i++){
      const s=from+i*step;
      const blend=MathUtils.smoothstep(s,from,settle)*(1-MathUtils.smoothstep(s,leave,to));
      const layered=from===825?1+.07*Math.cos(s*.029)+.045*Math.sin(s*.057):1;
      for(let k=0;k<width;k++){
        const [u,v]=route.point(s,bands[k]!);
        pts.push(new Vector2(u-x,z-v));h.push(heights[k]!*blend*layered);
      }
    }
    const seam:number[]=[];
    for(let r=0;r<rows;r++)seam.push(at(r,0));
    for(let k=1;k<width;k++)seam.push(at(rows-1,k));
    for(let r=rows-2;r>=0;r--)seam.push(at(r,width-1));
    for(let k=width-2;k>=1;k--)seam.push(at(0,k));
    holes.push(seam.map(j=>pts[j]!));boundary.push(...seam);
    for(let r=0;r<rows-1;r++)for(let k=0;k<width-1;k++){
      const a=at(r,k),b=at(r+1,k),c=at(r,k+1),d=at(r+1,k+1);
      face(a,b,c);face(b,d,c);
    }
  }
  const remap=[0,1,2,3,...boundary];
  for(const [a,b,c] of ShapeUtils.triangulateShape(pts.slice(0,4),holes))face(remap[a]!,remap[b]!,remap[c]!);
  const geometry=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(pts.flatMap(({x,y},i)=>[x,y,h[i]!]),3));
  geometry.setIndex(ix);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return geometry;
}

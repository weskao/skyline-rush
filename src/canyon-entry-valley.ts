import { BufferGeometry, Float32BufferAttribute, MathUtils, ShapeUtils, Vector2 } from 'three';
import { classicRoadRoute } from './classic-road-routes.ts';

type FloorProfile = {from:number;to:number;step:number;settle:number;leave:number; bands:readonly number[];heights:readonly number[];
  /** Metres at height 1, for a cut that follows the road instead of one fixed depth. */
  level?:(s:number)=>number};
const profile=[
  {from:490,to:900,step:10,settle:620,leave:780,
    bands:[13.2,16,23,36,47,56,65], heights:[0,0,-8,-20,-18,-9,0]},
  {from:825,to:1165,step:20,settle:880,leave:1110,
    bands:[124,129,136,150,170,195,222], heights:[0,2.8,11.4,16.5,19.3,11.8,0]},
] as const;
// Canyon is a built-in entry in the classic road registry.
const route=classicRoadRoute('canyon')!;
const [x,z]=route.point(675);
export const CANYON_ENTRY_ANCHOR={x,y:route.elevation!(675),z};

/** One stitched original-floor draw: the near trough and a visible low far bank. */
export function createCanyonEntryValley(){
  return canyonFloor(profile,CANYON_ENTRY_ANCHOR,3800,false);
}

const [lx,lz]=route.point(1720);
export const CANYON_LEDGE_ANCHOR={x:lx,y:route.elevation!(1720),z:lz};
const ledge:readonly FloorProfile[]=[{from:1810,to:2200,step:19.5,settle:1870,leave:2140,
  bands:[0,3,7,11,18,34,57],heights:[0,1.5,8,21,25,17,0]}];
export function createCanyonSecondLedge(){
  return canyonFloor(ledge,CANYON_LEDGE_ANCHOR,4220,true);
}

// The flat floor rides 6 m under the car, so on the way down it covered the road 110 m ahead.
const DESCENT_FROM=3900;
const [dx,dz]=route.point(DESCENT_FROM);
export const CANYON_DESCENT_ANCHOR={x:dx,y:route.elevation!(DESCENT_FROM),z:dz};
const descent:readonly FloorProfile[]=[{from:DESCENT_FROM,to:6960,step:30,settle:DESCENT_FROM+30,leave:6900,
  bands:[-92,-84,-72,-64,64,72,84,92],heights:[0,.46,.54,1,1,.54,.46,0],
  level:s=>route.elevation!(s)-CANYON_DESCENT_ANCHOR.y}];
/** A stepped cut that keeps the sand 6 m under the road from the landing to the hairpin's low point. */
export function createCanyonDescentCut(){
  return canyonFloor(descent,CANYON_DESCENT_ANCHOR,3800,false);
}
/** How far the descent cut is open at this station; the floor beside the gap stays the flat one. */
export const canyonDescentWeight=(s:number)=>
  MathUtils.smoothstep(s,3670,3790)*(1-MathUtils.smoothstep(s,6950,7050));

function canyonFloor(sections:readonly FloorProfile[],anchor:{x:number;z:number},half:number,oblique:boolean){
  const pts=[new Vector2(-half,-half),new Vector2(half,-half),
    new Vector2(half,half),new Vector2(-half,half)];
  const h=[0,0,0,0], ix:number[]=[], holes:Vector2[][]=[], boundary:number[]=[];
  const face=(a:number,b:number,c:number)=>{
    const p=pts[a]!,q=pts[b]!,r=pts[c]!;
    if((q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x)>0)ix.push(a,b,c);else ix.push(a,c,b);
  };
  for(const {from,to,step,settle,leave,bands,heights,level} of sections){
    const width=bands.length, rows=(to-from)/step+1, offset=pts.length;
    const at=(r:number,k:number)=>offset+r*width+k;
    for(let i=0;i<rows;i++){
      const s=from+i*step;
      const blend=MathUtils.smoothstep(s,from,settle)*(1-MathUtils.smoothstep(s,leave,to));
      const t=(s-from)/(to-from);
      const shift=oblique?141+8*Math.cos(5*t)+29*t:0;
      // One notch separates the two unequal shoulders of the second, oblique ledge.
      const layered=oblique?(1+.065*Math.sin(t*8.3))*(1-.35*Math.exp(-(((t-.56)/.116)**2))):
        from===825?1+.07*Math.cos(s*.029)+.045*Math.sin(s*.057):level?.(s)??1;
      for(let k=0;k<width;k++){
        const [u,v]=route.point(s,bands[k]!+shift);
        pts.push(new Vector2(u-anchor.x,anchor.z-v));h.push(heights[k]!*blend*layered);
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

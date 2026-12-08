import * as THREE from 'three';
import { trackFrame } from './track-paths.ts';
import { terrainHeight } from './world-tour-terrain-profile.js';

const WALLS = [
  [190, 620, -1], [865, 1440, -1], [1640, 2030, -1],
  [2185, 2695, 1], [2870, 3050, -1],
] as const;
const FACE = 17.6;
const END_TAPER = 15;

/** Lay quarried granite into the existing uphill mesh, not over the road. */
export function alpineGraniteGeometry(vertices: number[], triangles: number[],
  start: number, end: number, side: number, low: boolean) {
  // White vertex values retain the existing meadow and rock material exactly.
  const colors = Array<number>(vertices.length).fill(1);
  const grid = low ? 4 : 3;
  const courses = low ? 2 : 3;
  const frames = new Map<number, ReturnType<typeof trackFrame>>();
  const row = (s: number, lead: number, tail: number, rise: number, lateral: number) => {
    let f = frames.get(s);
    if (!f) { f = trackFrame('alpine', s, true); frames.set(s, f); }
    const t = THREE.MathUtils.smoothstep(Math.min(s-lead,tail-s),0,END_TAPER);
    const up = (terrainHeight('alpine', s, side, lateral) ?? 0) - .06 + t*rise;
    return [f.point.x+f.right[0]*side*lateral+f.up[0]*up,
      f.point.y+f.right[1]*side*lateral+f.up[1]*up,
      f.point.z+f.right[2]*side*lateral+f.up[2]*up];
  };
  const quad = (a: number[], b: number[], c: number[], d: number[], shade: number, mortar = false) => {
    const i = vertices.length/3;
    vertices.push(...a,...b,...c,...d);
    triangles.push(i,i+1,i+2,i+1,i+3,i+2);
    for (let v=0;v<4;v++) colors.push(shade*1.22,shade*(mortar ? .99 : 1.03),shade*1.16);
  };
  for (const [lead,tail,wallSide] of WALLS) {
    if (side!==wallSide || end<=lead || start>=tail) continue;
    const from=Math.max(start,lead), to=Math.min(end,tail);
    const visit = (offset: number, render: (a: number,b: number,block: number) => void) => {
      const first=Math.floor((from-offset)/grid);
      for(let block=first;block*grid+offset<to;block++){
        const a=Math.max(from,block*grid+offset), b=Math.min(to,(block+1)*grid+offset);
        if(b-a>.025)render(a,b,block);
      }
    };
    visit(0,(a,b)=>{
      const face=FACE+.095, cap=23;
      const rimA=row(a,lead,tail,3.10,face),rimB=row(b,lead,tail,3.10,face);
      quad(row(a,lead,tail,0,face),row(b,lead,tail,0,face),rimA,rimB,.83,true);
      quad(rimA,rimB,row(a,lead,tail,-.02,cap),row(b,lead,tail,-.02,cap),1.19);
    });
    for(let layer=0;layer<courses;layer++){
      const offset=layer%2*grid/2, height=3.05/courses;
      visit(offset,(a,b,block)=>{
        // A recessed seam exists on either side of each stone; artificial
        // chunk cuts never add a seam in the middle of a staggered block.
        const left=a+.055*Number(Math.abs(a-(block*grid+offset))<1e-4);
        const right=b-.055*Number(Math.abs(b-((block+1)*grid+offset))<1e-4);
        if(right-left<.02)return;
        const floor=layer*height+.055, ceiling=(layer+1)*height-.045;
        const shade=1.04+((block*17+layer*11)%13)*.022;
        const rock=FACE+(block%4)*.012;
        quad(row(left,lead,tail,floor,rock),row(right,lead,tail,floor,rock),
          row(left,lead,tail,ceiling,rock+.018),row(right,lead,tail,ceiling,rock+.018),shade);
      });
    }
  }
  return new THREE.Float32BufferAttribute(colors,3);
}

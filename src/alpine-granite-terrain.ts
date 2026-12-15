import { setAlpineSlopeMask } from './alpine-granite-relief.ts';
import { appendAlpineDescentValley } from './alpine-descent-valley.ts';
import { ALPINE_SCREE_RANGE, appendAlpineChuteScree } from './alpine-chute-scree.ts';
import * as THREE from 'three';
import { trackFrame } from './track-paths.ts';
import { appendAlpineRackBed, type AlpineRackFascia } from './alpine-rack-bed.ts';
import { appendAlpineDescentParapets, appendAlpineUphillParapets } from './alpine-descent-parapet.ts';
import { appendAlpineRackGallery } from './alpine-rack-gallery.ts';
import { appendAlpineRackCatenary } from './alpine-rack-catenary.ts';
import { appendAlpineRackPortals } from './alpine-rack-portals.ts';
import { terrainHeight } from './world-tour-terrain-profile.js';

const WALLS = [
  [190, 620, -1], [865, 1440, -1], [1640, 2030, -1],
  [2185, 2695, 1], [2870, 3050, -1],
] as const;
export function alpineSupersededBankProp(kind:string,station:number):boolean {
  if(kind==='stone-wall')return WALLS.some(([from,to])=>station>=from&&station<to);
  return (kind==='rock-cut'||kind==='rail-track')&&station>=ALPINE_SCREE_RANGE[0]&&station<ALPINE_SCREE_RANGE[1];
}
const FACE = 17.6;
const END_TAPER = 15;
const TOE_FROST_COLOR=[3.1,3.3,3.78] as const;
const frostToe = (station:number) => {
  const edge=THREE.MathUtils.smoothstep(Math.min(station-892,1138-station),0,18);
  const drift=.53+.26*Math.sin(station*.128)+.18*Math.sin(station*.301+.7);
  return edge*.51*THREE.MathUtils.smoothstep(drift,.20,.88);
};
// Off-road coping and a recessed, shaded bed; rises are above the original slope.
const DRAIN = [[16.36,.02,1.31],[16.51,.40,.92],[16.68,.15,.54],
  [17.21,.15,.84],[17.40,.40,1.24],[17.57,.02,1.19]] as const;

// Snow collects high and in the folds; the shoulder stays visually separate.
const RINGS = [0,.14,.38,.65];
const fillMountainColors = (start: number, end: number, side: number, vertices: readonly number[], detailed: boolean) => {
  const rows = vertices.length / 12;
  const colors: number[] = [];
  for (let row=0;row<rows;row++) {
    const s=start+(end-start)*row/(rows-1);
    for (let ring=0;ring<RINGS.length;ring++) {
      const broad=Math.sin(s*.019+side*2.2-ring*.64);
      const narrow=Math.sin(s*.043+ring*2.08);
      const falloff=RINGS[ring] ?? 0;
      const drift=falloff+.20*broad+.14*narrow;
      const rise=vertices[(row*4+ring)*3+1]!-vertices[row*12+1]!;
      // The lowered peak-view meadow keeps exposed ground. Higher windward folds
      // gather cold drifts; the same absolute station produces the same seam and LOD color.
      const snow=ring<2?THREE.MathUtils.smoothstep(drift,.28,.87)
        :THREE.MathUtils.smoothstep(drift,.27,.78)*THREE.MathUtils.smoothstep(rise,7,30);
      const shading=.99+.12*broad+.085*narrow;
      let r=1.18+snow*4.65, g=1.12+snow*4.0, b=1.32+snow*5.6;
      if(detailed && side<0 && (ring===1 || ring===2) && s>6305 && s<7040){
        // Snow hangs in the left chute folds, not on the shoulder or the skyline.
        const shore=THREE.MathUtils.smoothstep(Math.min(s-6305,7040-s),0,72);
        const crease=THREE.MathUtils.smoothstep(.47+.27*broad+.19*narrow,.12,.83);
        const deposit=shore*THREE.MathUtils.smoothstep(rise,4,17)*crease*(ring===1?.29:.60);
        r=THREE.MathUtils.lerp(r,8.55,deposit);
        g=THREE.MathUtils.lerp(g,8.65,deposit);
        b=THREE.MathUtils.lerp(b,10.05,deposit);
      }
      if(detailed && side<0 && (ring===1 || ring===2) && s>8430 && s<9060){
        // Lower slate bands on the sheltered cut; leave the shoulder and high drifts intact.
        const taper=THREE.MathUtils.smoothstep(Math.min(s-8430,9060-s),0,72);
        const vein=Math.sin(s*.037+ring*.81+.44*Math.sin(s*.015));
        const mix=taper*(ring===1?.35:.76)*(.65+.35*THREE.MathUtils.smoothstep(vein,-.72,.81));
        r=THREE.MathUtils.lerp(r,1.12,mix);
        g=THREE.MathUtils.lerp(g,.97,mix);
        b=THREE.MathUtils.lerp(b,.85,mix);
      }
      colors.push(shading*r,shading*g,shading*b);
    }
  }
  return colors;
};

type Point = number[];
const litTriangle = (a: Point,b: Point,c: Point) => {
  const [ux,uy,uz]=[b[0]!-a[0]!,b[1]!-a[1]!,b[2]!-a[2]!];
  const [vx,vy,vz]=[c[0]!-a[0]!,c[1]!-a[1]!,c[2]!-a[2]!];
  return (uy*vz-uz*vy)**2+(uz*vx-ux*vz)**2+(ux*vy-uy*vx)**2>.000001;
};

/** Lay quarried granite into the existing uphill mesh, not over the road. */
export function styleAlpineTerrain(vertices: number[], triangles: number[],
  start: number, end: number, side: number, low: boolean, finite: boolean, medium: boolean, rackFascia?: AlpineRackFascia[]) {
  const colors = fillMountainColors(start,end,side,vertices,finite&&!low);
  if(finite)appendAlpineDescentValley(vertices,triangles,colors,start,end,side);
  // Medium keeps the silhouette and three courses; wider blocks reduce only cladding geometry.
  const grid = low ? 4 : medium ? 6 : 3;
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
  const quad = (a: number[], b: number[], c: number[], d: number[], shade: number, mortar = false, toe?:readonly [number,number]) => {
    const i = vertices.length/3;
    const first=litTriangle(a,b,c), second=litTriangle(b,d,c);
    if(!first&&!second)return;
    if(first&&second){
      vertices.push(...a,...b,...c,...d);
      triangles.push(i,i+1,i+2,i+1,i+3,i+2);
    }else{
      vertices.push(...(first?a:b),...(first?b:d),...c);
      triangles.push(i,i+1,i+2);
    }
    if(!toe){
      for(let v=0;v<(first&&second?4:3);v++) colors.push(shade*1.22,shade*(mortar ? .99 : 1.03),shade*1.16);
      return;
    }
    const r=shade*1.22, g=shade*1.03, blue=shade*1.16;
    for(const v of first&&second?[0,1,2,3]:first?[0,1,2]:[1,3,2]){
      const weight=v<2?toe[v]!:0;
      colors.push(THREE.MathUtils.lerp(r,TOE_FROST_COLOR[0],weight),
        THREE.MathUtils.lerp(g,TOE_FROST_COLOR[1],weight),THREE.MathUtils.lerp(blue,TOE_FROST_COLOR[2],weight));
    }
  };
  for (const [lead,tail,wallSide] of WALLS) {
    if (side!==wallSide || end<=lead || start>=tail) continue;
    const from=Math.max(start,lead), to=Math.min(end,tail);
    // Follow the same world-distance rows at each streamed seam. The inlet
    // and outlet taper into the hillside, not into the playable shoulder.
    const drainStep = low || medium ? 24 : 12;
    for(let s=from;s<to;){
      const t=Math.min(to,(Math.floor(s/drainStep)+1)*drainStep);
      for(let i=1;i<DRAIN.length;i++){
        const [x,up,shade]=DRAIN[i-1]!, [nextX,nextUp]=DRAIN[i]!;
        quad(row(s,lead,tail,up,x),row(t,lead,tail,up,x),
          row(s,lead,tail,nextUp,nextX),row(t,lead,tail,nextUp,nextX),shade,i===3);
      }
      s=t;
    }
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
          row(left,lead,tail,ceiling,rock+.018),row(right,lead,tail,ceiling,rock+.018),shade,false,
          finite&&!low&&lead===865&&layer===0&&right>892&&left<1138
            ? [frostToe(left),frostToe(right)] : undefined);
      });
    }
  }
  appendAlpineChuteScree(vertices,triangles,colors,start,end,side,low);
  appendAlpineUphillParapets(vertices,triangles,colors,start,end,side,low);
  appendAlpineDescentParapets(vertices,triangles,colors,start,end,side,low);
  appendAlpineRackBed(vertices,triangles,colors,start,end,side,low,rackFascia);
  // Rails and overhead wire are laid before the two original structural tails.
  appendAlpineRackCatenary(vertices,triangles,colors,start,end,side,low);
  appendAlpineRackGallery(vertices,triangles,colors,start,end,side,low,finite);
  appendAlpineRackPortals(vertices,triangles,colors,start,end,side,low);
  return new THREE.Float32BufferAttribute(colors,3);
}

/** The packed relief shader needs the authored facade stations after the mesh positions exist. */
export function buildAlpineBankStyle(geometry: THREE.BufferGeometry, vertices: number[], triangles: number[],
  start: number, end: number, side: number, packed: boolean, low: boolean, finite: boolean, medium: boolean) {
  const fascia: AlpineRackFascia[] | undefined = packed && !low && finite ? [] : undefined;
  geometry.setAttribute('color', styleAlpineTerrain(vertices, triangles, start, end, side, low, finite, medium, fascia));
  return fascia ? () => setAlpineSlopeMask(geometry, fascia) : null;
}

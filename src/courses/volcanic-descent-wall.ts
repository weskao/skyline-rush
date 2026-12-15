import * as THREE from 'three';
import { sampleVolcanicRoute } from './volcanic-crown.ts';

type Window = readonly [number,number];
// At most one window may touch any 240 m stream chunk. Ground-7 stops short of
// the gorge flight's ground track (17 m clear of every playable corridor).
const WINDOWS: Readonly<Partial<Record<string, readonly Window[]>>> = {
  'ground-7': [[504,1000],[1200,1440]],
  'ground-8': [[96,1392]],
  // Start on the next ground edge, not on the exposed join or the lava side.
  'ground-9': [[120,1188]],
};
const STEP = 12, POINTS_PER_SECTION = 6;
const SHOULDER = new THREE.Color('#1b1b20');
const FACETS = ['#211d25','#3e302f','#322930','#59453d','#3b3033','#261f29'].map(hex=>new THREE.Color(hex));

/** A broken caldera rim rooted in the left shoulder, outside the racing corridor. */
export function dressVolcanicDescentWall(shoulder: THREE.BufferGeometry, edge: string,
  from: number, to: number, half: number): THREE.BufferGeometry {
  const window=WINDOWS[edge]?.find(([a,b])=>Math.min(to,b)>Math.max(from,a));
  if(!window) return shoulder;
  const first=Math.max(from,window[0]), last=Math.min(to,window[1]);
  const old=shoulder.getAttribute('position'), start=old.count;
  const positions=Array.from(old.array), faces=Array.from(shoulder.index!.array), colors:number[]=[];
  for(let i=0;i<start;i++) colors.push(SHOULDER.r,SHOULDER.g,SHOULDER.b);
  const sections=[first];
  for(let s=Math.floor(first/STEP)*STEP+STEP;s<last;s+=STEP) sections.push(s);
  sections.push(last);
  for(const s of sections){
    const f=sampleVolcanicRoute(edge,s);
    const t=Math.min(s-window[0],window[1]-s);
    const envelope=THREE.MathUtils.smoothstep(t,0,96);
    const wave=Math.sin(s*.024)+.61*Math.sin(.119*s+1.8)+.32*Math.cos(s*.21);
    const inSlope=27+2.9*Math.sin(s*.038);
    const heel=45+1.5*Math.sin(s*.053);
    const foot=(l:number)=>-3-(l-2)*18/48;
    const height=envelope*(32+8.5*wave);
    const bands=[
      [inSlope,foot(inSlope)],
      [inSlope+1.9,foot(inSlope+1.9)+height*(.29+.07*Math.sin(s*.16))],
      [inSlope+3.5,foot(inSlope+3.5)+height*(.51+.06*Math.cos(s*.137))],
      [inSlope+5.5,foot(inSlope+5.5)+height],
      [heel-2.5,foot(heel-2.5)+height*.73],
      [heel,foot(heel)],
    ];
    for(const [i,[l,y]] of bands.entries()){
      positions.push(...f.point.map((p,k)=>p-f.right[k]*(half+l)+f.up[k]*y));
      const shade=1+.15*Math.sin(s*.084+i*.86)+.08*Math.cos(s*.23);
      const c=FACETS[i];
      colors.push(c.r*shade,c.g*shade,c.b*shade);
    }
  }
  for(let row=0;row<sections.length-1;row++) for(let band=0;band<POINTS_PER_SECTION-1;band++){
    const a=start+row*POINTS_PER_SECTION+band,b=a+POINTS_PER_SECTION;
    faces.push(a,b,a+1,a+1,b,b+1);
  }
  shoulder.userData.descentWallStart=start;
  shoulder.userData.descentWallSections=sections;
  shoulder.userData.descentWallEnd=positions.length/3;
  shoulder.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  shoulder.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  shoulder.setIndex(faces);
  shoulder.deleteAttribute('normal');
  shoulder.computeVertexNormals();
  return shoulder;
}

import type { CoursePoint3 } from '../course-graph.ts';
import { routeSampleDistances, sampleVisualRoute, type CourseRouteFrame } from '../course-route-frame.ts';
import { SKYFALL_COURSE, SKYFALL_GRAPH, getSkyfallEdgeLength, hasSkyfallRoadContact } from './skyfall-archipelago.ts';

/**
 * Skyfall's race physics is measured in relative lane/altitude and arc metres.
 * The authored air and ground pads overlap in XZ at different Y (up to several
 * metres). Build ONE visible surface where they overlap, without moving gates,
 * gap endpoints, odometers, AI or record keys. All visual consumers use this
 * same projection; no per-car offset, hidden deck or camera-dependent clipping.
 */
export const SKYFALL_DRIVE_LIMIT = 10.2;
export function skyfallRoadMarks(edgeId: string, start: number, end: number): number[] {
  const edge = SKYFALL_COURSE.edges.find(e => e.id === edgeId)!;
  const marks = [start, end, ...edge.gaps.flatMap(g => [g.from,g.to])
    .filter(s => s > start && s < end),
    ...routeSampleDistances(SKYFALL_GRAPH, edgeId).filter(s => s > start && s < end)];
  for (let s = Math.ceil(start / 2) * 2; s < end; s += 2) if (s > start) marks.push(s);
  return marks.sort((a,b) => a-b).filter((s,i,all) => !i || s-all[i-1] > 1e-6);
}
const sub = (a: CoursePoint3,b: CoursePoint3): CoursePoint3 => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross = (a: CoursePoint3,b: CoursePoint3): CoursePoint3 =>
  [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = (a: CoursePoint3, fallback: CoursePoint3): CoursePoint3 => {
  const l = Math.hypot(...a); return l > 1e-8 ? [a[0]/l,a[1]/l,a[2]/l] : fallback;
};
const smooth = (x: number) => { const t = Math.max(0,Math.min(1,x)); return t*t*(3-2*t); };
const raw = (id: string,s: number) => sampleVisualRoute(SKYFALL_GRAPH,id,s);
const offset = (f: CourseRouteFrame,x: number): CoursePoint3 =>
  [f.point[0]+f.right[0]*x,f.point[1]+f.right[1]*x,f.point[2]+f.right[2]*x];
const CELL = 48, BLEND = 30;
type Segment = { a: CourseRouteFrame; b: CourseRouteFrame; vertices: CoursePoint3[] };
type Index = Map<string, Segment[]>;
const indices = new Map<string, Index>();
function indexFor(edgeId: string): Index {
  const cached = indices.get(edgeId);
  if (cached) return cached;
  const index: Index = new Map(), marks = skyfallRoadMarks(edgeId,0,getSkyfallEdgeLength(edgeId));
  let a = raw(edgeId,marks[0]);
  for (let i=1;i<marks.length;i++) {
    const b = raw(edgeId,marks[i]);
    const lanes = [-a.width/2,-SKYFALL_DRIVE_LIMIT,SKYFALL_DRIVE_LIMIT,a.width/2];
    const vertices = [...lanes.map(x=>offset(a,x)),...lanes.map(x=>offset(b,x))];
    const seg = {a,b,vertices}, pad = a.width/2+BLEND+2;
    const loX = Math.floor((Math.min(a.point[0],b.point[0])-pad)/CELL);
    const hiX = Math.floor((Math.max(a.point[0],b.point[0])+pad)/CELL);
    const loZ = Math.floor((Math.min(a.point[2],b.point[2])-pad)/CELL);
    const hiZ = Math.floor((Math.max(a.point[2],b.point[2])+pad)/CELL);
    for(let x=loX;x<=hiX;x++) for(let z=loZ;z<=hiZ;z++) {
      const key=x+':'+z, list=index.get(key);
      if(list) list.push(seg); else index.set(key,[seg]);
    }
    a=b;
  }
  indices.set(edgeId,index);
  return index;
}
/** Exact vertical intersection with a road triangle in the XZ plane. */
function triangleY(a: CoursePoint3,b: CoursePoint3,c: CoursePoint3,x: number,z: number): number | undefined {
  const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2];
  const det=bx*cz-bz*cx;
  if(Math.abs(det)<1e-9)return;
  const u=((x-a[0])*cz-(z-a[2])*cx)/det, v=(bx*(z-a[2])-bz*(x-a[0]))/det;
  if(u < -1e-6 || v < -1e-6 || u+v > 1+1e-6)return;
  return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
}
function groundProjection(edgeId: string,x: number,z: number,referenceY: number) {
  const list=indexFor(edgeId).get(Math.floor(x/CELL)+':'+Math.floor(z/CELL));
  if(!list)return;
  let distance=Infinity, nearestY=0, surface: number | undefined;
  for(const seg of list) {
    const a=seg.a.point,b=seg.b.point,dx=b[0]-a[0],dz=b[2]-a[2];
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/Math.max(1e-9,dx*dx+dz*dz)));
    const d=Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t), y=a[1]+(b[1]-a[1])*t;
    if(d < distance && Math.abs(y-referenceY)<32) {distance=d;nearestY=y;}
    if(d>seg.a.width/2+4 || Math.abs(y-referenceY)>=32) continue;
    const v=seg.vertices;
    for(let j=0;j<3;j++) for(const hit of [triangleY(v[j],v[j+1],v[j+4],x,z),triangleY(v[j+1],v[j+5],v[j+4],x,z)]) {
      if(hit!==undefined && (surface===undefined || Math.abs(hit-referenceY)<Math.abs(surface-referenceY)))surface=hit;
    }
  }
  return {distance, nearestY, surface};
}
const twinFor = (id: string) => {
  const edge=SKYFALL_COURSE.edges.find(e=>e.id===id);
  return edge?.mode==='air' ? SKYFALL_COURSE.edges.find(e=>e.mode==='ground' && e.from===edge.from && e.to===edge.to) : undefined;
};
const twins = new Map(SKYFALL_COURSE.edges.filter(e=>e.mode==='air').map(e=>[e.id,twinFor(e.id)!]));

/** Surface coordinates: the ground mesh owns common pads; air paint/deck is
 * biased slightly below it only where it actually overlaps the ground triangles. */
export function skyfallVisualSurface(edgeId: string,s: number,lateral=0,deck=false): CoursePoint3 {
  const f=raw(edgeId,s), p=offset(f,lateral), twin=twins.get(edgeId);
  if(!twin)return p;
  const projection=groundProjection(twin.id,p[0],p[2],p[1]);
  if(!projection)return p;
  const {distance,nearestY,surface}=projection;
  if(surface!==undefined) return [p[0],surface-(deck ? .035 : 0),p[2]];
  const weight=1-smooth((distance-twin.width/2)/BLEND);
  return [p[0],p[1]+(nearestY-p[1])*weight,p[2]];
}

export function skyfallSharedPad(edgeId: string,s: number,lateral=0): boolean {
  const twin=twins.get(edgeId);
  if(!twin)return false;
  const p=offset(raw(edgeId,s),lateral);
  return groundProjection(twin.id,p[0],p[2],p[1])?.surface!==undefined;
}

/** Frame follows the projected surface, including cross-slope through a shared
 * pad. At junctions preserve the authoritative endpoint frame on both branches. */
export function skyfallVisualFrame(edgeId: string,s: number,lateral=0): CourseRouteFrame {
  const f=raw(edgeId,s);
  if(!twins.has(edgeId))return f;
  const point=skyfallVisualSurface(edgeId,s);
  if(f.localS<.001 || getSkyfallEdgeLength(edgeId)-f.localS<.001)return {...f,point};
  const front=skyfallVisualSurface(edgeId,f.localS+1,lateral), back=skyfallVisualSurface(edgeId,f.localS-1,lateral);
  const rightSample=skyfallVisualSurface(edgeId,f.localS,lateral+.5), leftSample=skyfallVisualSurface(edgeId,f.localS,lateral-.5);
  const forward=unit(sub(front,back),f.forward), right=unit(cross(forward,unit(cross(sub(rightSample,leftSample),forward),f.up)),f.right);
  const up=unit(cross(right,forward),f.up);
  return {...f,point,forward,right,up};
}

/** Mesh, vehicle, shadow, pickups and camera use the same surface coordinates. */
export function skyfallVisualPosition(edgeId: string,s: number,lateral=0,altitude=0,deck=false): CoursePoint3 {
  const point=skyfallVisualSurface(edgeId,s,lateral,deck);
  if(!altitude)return point;
  const f=skyfallVisualFrame(edgeId,s,lateral);
  return [point[0]+f.up[0]*altitude,point[1]+f.up[1]*altitude,point[2]+f.up[2]*altitude];
}

/** The exact triangles emitted by makeRoad, cached by fixed mesh station. The
 * wheel contact query checks only the short piece beneath the car, not the scene. */
type SurfaceRows = {marks: number[]; rows: Map<number, CoursePoint3[]>};
const surfaceRows = new Map<string,SurfaceRows>();
function rowsFor(edgeId: string): SurfaceRows {
  let rows=surfaceRows.get(edgeId);
  if(!rows){rows={marks:skyfallRoadMarks(edgeId,0,getSkyfallEdgeLength(edgeId)),rows:new Map()};surfaceRows.set(edgeId,rows);}
  return rows;
}
function rowAt(edgeId:string, rows:SurfaceRows,i:number):CoursePoint3[] {
  let row=rows.rows.get(i);
  if(!row){
    const s=rows.marks[i],half=raw(edgeId,s).width/2;
    row=[-half,-SKYFALL_DRIVE_LIMIT,SKYFALL_DRIVE_LIMIT,half].map(x=>skyfallVisualSurface(edgeId,s,x,true));
    rows.rows.set(i,row);
  }
  return row;
}
export function skyfallDeckHeightAt(edgeId:string,localS:number,x:number,z:number,referenceY:number):number|undefined {
  if(!hasSkyfallRoadContact(edgeId,localS))return;
  const rows=rowsFor(edgeId), marks=rows.marks;
  let low=0,high=marks.length-1;
  while(low+1<high){const mid=(low+high)>>1;if(marks[mid]<localS-16)low=mid;else high=mid;}
  let closest:number|undefined;
  const accept=(y:number|undefined)=>{if(y!==undefined&&(closest===undefined||Math.abs(y-referenceY)<Math.abs(closest-referenceY)))closest=y;};
  for(let i=Math.max(0,low);i<marks.length-1&&marks[i]<localS+16;i++){
    if(!hasSkyfallRoadContact(edgeId,(marks[i]+marks[i+1])/2))continue;
    const a=rowAt(edgeId,rows,i),b=rowAt(edgeId,rows,i+1);
    for(let j=0;j<3;j++){accept(triangleY(a[j],a[j+1],b[j],x,z));accept(triangleY(a[j+1],b[j+1],b[j],x,z));}
  }
  const twin=twins.get(edgeId);
  if(twin){
    const ground=groundProjection(twin.id,x,z,referenceY)?.surface;
    // The visible shared pad is the ground-owned top, not the recessed air deck.
    if(ground!==undefined && (closest===undefined || Math.abs(ground-closest)<.5))closest=ground;
  }
  return closest;
}

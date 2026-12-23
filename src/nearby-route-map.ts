import { classicMinimapShortcuts, SHORTCUT_DASH } from './minimap-shortcuts.ts';
import type { ClassicRoad } from './classic-road-routes.ts';
import { tokyoMapFeatures, tokyoMapGeometry } from './tokyo-route-map.ts';
import { tokyoDriverFrame } from './tokyo-shortcuts.ts';
import { trackPoint, trackFrame } from './track-paths.ts';
import { raceTrack } from './race-tracks.ts';
import { minimapGraph } from './course-minimap.ts';
import { COURSE_RUNTIMES } from './course-runtimes.ts';
import { sampleRoute, sampleRoutePoint, routeLength } from './course-route-frame.ts';
import { groundAt } from './course-items.ts';
import { SKY_SPIRAL } from './sky-track.ts';
import type { CourseRuntime } from './course-race.ts';
import { navigationFrame } from './navigation-frame.ts';
import { sampleRoadSpan, spanPath, createTravelledPath, type RoadSpan } from './navigation-road-progress.ts';
import { CIRCUIT_ID, circuitDistance } from './circuit-track.ts';

interface Point { x: number; y: number }
interface Driver { tokyoShortcut?:string; id: string; distance: number; x?: number }
type Gap = readonly [number, number];
const NS = 'http://www.w3.org/2000/svg';
const SECTOR = 100;
const kinds = ['road','flight','upper','shortcut','jump','caps'] as const;
type Geometry = Record<typeof kinds[number],string> & { spans: RoadSpan[] };
const empty = (): Geometry => ({ road:'',flight:'',upper:'',shortcut:'',jump:'',caps:'',spans:[] });
const finiteCache = new Map<string,Geometry>();
const coord = (p: Point) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
const make = (tag:string, attrs:Record<string,string>) => {
  const node = document.createElementNS(NS,tag);
  for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  return node;
};
const write = (node:SVGElement,key:string,value:string) => {
  if(node.getAttribute(key)!==value) node.setAttribute(key,value);
};
const classicPoint = (id:string,d:number,streaming=false):Point => {
  const p=trackPoint(id,d,streaming);
  return {x:p.x,y:p.z};
};
function span(at:(d:number)=>Point,from:number,to:number):string {
  if(to<=from) return '';
  return spanPath(sampleRoadSpan(at,from,to));
}
function addRoadSpan(out:Geometry,at:(d:number)=>Point,from:number,to:number,edgeId='') {
  if(to<=from) return;
  const sampled=sampleRoadSpan(at,from,to,edgeId);
  out.spans.push(sampled);
  out.road+=spanPath(sampled);
}
/** Split the road at physics-authored gaps; no background-colour masking. */
function addRoad(out:Geometry,at:(d:number)=>Point,length:number,gaps:readonly Gap[],edgeId='') {
  let start=0;
  for(const [from,to] of [...gaps].sort((a,b)=>a[0]-b[0])) {
    addRoadSpan(out,at,start,from,edgeId);
    out.jump+=span(at,from,to);
    for(const end of [from,to]) {
      const p=at(end), a=at(Math.max(0,end-2)), b=at(Math.min(length,end+2));
      const dx=b.x-a.x, dy=b.y-a.y, size=Math.hypot(dx,dy)||1;
      const nx=-dy/size*18, ny=dx/size*18;
      out.caps+=`M${coord({x:p.x-nx,y:p.y-ny})} L${coord({x:p.x+nx,y:p.y+ny})}`;
    }
    start=to;
  }
  addRoadSpan(out,at,start,length,edgeId);
}
/** Derived path strings only; the physics track/graph is the sole authored geometry. */
function finiteGeometry(id:string):Geometry {
  const cached=finiteCache.get(id);
  if(cached) return cached;
  const out=empty(), graph=minimapGraph(id);
  if(graph) {
    const required=new Set(graph.groundRoute);
    for(const edge of graph.edges) {
      const length=routeLength(graph,edge.id);
      const at=(d:number):Point=>{const p=sampleRoutePoint(graph,edge.id,d);return {x:p[0],y:p[2]};};
      const gaps=COURSE_RUNTIMES[id]?.spec.noRoad[edge.id]??[];
      if(!required.has(edge.id)){
        const alternative=sampleRoadSpan(at,0,length,edge.id);
        out.shortcut+=spanPath(alternative);
        // Preserve the solid pads and real red gap cue under the alternative line.
        if(gaps.length)addRoad(out,at,length,gaps,edge.id);
        else out.spans.push(alternative);
      } else if(edge.mode==='flight') {
        out.flight+=span(at,0,length);
        if(gaps.length)addRoad(out,at,length,gaps,edge.id);
      } else addRoad(out,at,length,gaps,edge.id);
    }
  } else {
    const track=raceTrack(id)!;
    const at=(d:number)=>classicPoint(id,d);
    addRoad(out,at,track.length,track.sections.filter(s=>s.type==='gap').map(s=>[s.from,s.to] as const));
    if(id!=='tokyo')out.shortcut=classicMinimapShortcuts(id,true).map(route=>route.d).join('');
    if(id==='spiral') out.upper=span(at,(SKY_SPIRAL.start+SKY_SPIRAL.end)/2,SKY_SPIRAL.end);
  }
  finiteCache.set(id,out);
  return out;
}

export function createNearbyRouteMap(id:string,streaming:boolean,highway?:ClassicRoad) {
  const element=make('g',{class:'route-nearby','aria-hidden':'true',display:'none'});
  const guide=make('path',{class:'route-navigation-guide',d:'M12 40H22 M90 40H100 M12 76H22 M90 76H100 M52 7L56 3L60 7',fill:'none'});
  const world=make('g',{class:'route-navigation-world'});
  const paths=kinds.map(kind=>kind==='shortcut'&&(id==='tokyo'||streaming)?null:make('path',{
    class:`route-navigation-${kind}`+(kind==='shortcut'?' route-shortcut':''),fill:'none','vector-effect':'non-scaling-stroke',
    ...(kind==='shortcut'?{'stroke-dasharray':SHORTCUT_DASH}:{}),
  }));
  const casing=make('path',{class:'route-navigation-casing',fill:'none','vector-effect':'non-scaling-stroke'});
  const travelled=make('path',{class:'route-navigation-travelled',fill:'none','vector-effect':'non-scaling-stroke',d:''});
  world.append(casing,paths[0]!,travelled,...paths.slice(1).filter(node=>node!==null));
  if(id==='tokyo'&&!streaming) world.append(tokyoMapFeatures(true,make));
  const trail=createTravelledPath();
  element.append(guide,world);
  const graph=highway?null:minimapGraph(id);
  let sector:number|undefined, geometry:Geometry|undefined;
  let lastHeading:Point={x:0,y:-1};
  // Retain only the route edges actually completed, including while full view is active.
  const completed:string[]=[];
  let previousEdge:string|undefined, previousDistance=0;
  function observe(you:Driver|undefined,course?:CourseRuntime) {
    const current=you && course?.cars.get('YOU')?.travel.currentEdgeId;
    if(!graph||!you||!current) return;
    if(you.distance<previousDistance || (previousEdge && previousEdge!==current && completed.includes(current))) {
      const index=completed.indexOf(current);
      completed.splice(index<0?0:index);
    } else if(previousEdge && previousEdge!==current) {
      const old=graph.edges.find(e=>e.id===previousEdge), next=graph.edges.find(e=>e.id===current);
      if(old?.to===next?.from && old && !completed.includes(old.id)) completed.push(old.id);
      else completed.length=0; // recovery/teleport must not falsely paint a skipped branch
    }
    previousEdge=current; previousDistance=you.distance;
  }
  function pose(driver:Driver,course?:CourseRuntime) {
    const lateral=driver.x??0;
    if (highway) {
      const [x, y] = highway.point(driver.distance, lateral), angle = highway.heading(driver.distance);
      return { point: { x, y }, direction: { x: Math.sin(angle), y: -Math.cos(angle) } };
    }
    if(graph) {
      const travel=course?.cars.get(driver.id)?.travel;
      const at=travel?{edgeId:travel.currentEdgeId,localS:travel.localS}:groundAt(graph,driver.distance);
      const f=sampleRoute(graph,at.edgeId,at.localS);
      return {point:{x:f.point[0]+f.right[0]*lateral,y:f.point[2]+f.right[2]*lateral},direction:{x:f.forward[0],y:f.forward[2]}};
    }
    const f=(driver.tokyoShortcut ? tokyoDriverFrame(driver.tokyoShortcut,driver.distance) : undefined) ?? trackFrame(id,driver.distance,streaming);
    return {point:{x:f.point.x+f.right[0]*lateral,y:f.point.z+f.right[2]*lateral},direction:{x:f.forward[0],y:f.forward[2]}};
  }
  return {
    element,
    setVisible(visible:boolean){write(element,'display',visible?'inline':'none');},
    observe,
    update(drivers:readonly Driver[],course?:CourseRuntime,tokyoProgress?:(edge:string)=>number) {
      const you=drivers.find(d=>d.id==='YOU');
      if(!you){write(world,'visibility','hidden');return null;}
      write(world,'visibility','visible');
      const nextSector=Math.floor(you.distance/SECTOR);
      if(!geometry||(streaming&&nextSector!==sector)) {
        sector=nextSector;
        if(streaming) {
          geometry=empty();
          addRoadSpan(geometry,d=>{
            if (!highway) return classicPoint(id,d,true);
            const [x,y]=highway.point(d);return {x,y};
          },Math.max(0,nextSector*SECTOR-450),nextSector*SECTOR+950);
        } else geometry=finiteGeometry(id);
        kinds.forEach((kind,i)=>{const path=paths[i];if(path)write(path,'d',geometry![kind]);});
        write(casing,'d',geometry.road);
      }
      const travel=course?.cars.get('YOU')?.travel;
      const at=graph ? travel ? {edgeId:travel.currentEdgeId,localS:travel.localS} : groundAt(graph,you.distance) : null;
      const groundIndex=graph&&at&&!travel?graph.groundRoute.indexOf(at.edgeId):-1;
      const distance=id===CIRCUIT_ID&&!streaming?circuitDistance(you.distance):you.distance;
      const spans=tokyoProgress ? tokyoMapGeometry(true).spans : geometry.spans;
      const d=trail.update(spans,edgeId=>{
        if(tokyoProgress) return tokyoProgress(edgeId);
        if(!graph||!at) return distance;
        if(edgeId===at.edgeId) return at.localS;
        if(travel) return completed.includes(edgeId)?Infinity:0;
        const index=graph.groundRoute.indexOf(edgeId);
        return index>=0&&index<groundIndex?Infinity:0;
      });
      if(d!==null) write(travelled,'d',d);
      const player=pose(you,course);
      if(Math.hypot(player.direction.x,player.direction.y)>1e-6) lastHeading=player.direction;
      const frame=navigationFrame(player.point,lastHeading);
      write(world,'transform',frame.transform);
      return (driver:Driver)=>driver.id==='YOU'?frame.project(player.point):frame.project(pose(driver,course).point);
    },
  };
}

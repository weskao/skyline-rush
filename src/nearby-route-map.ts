import { trackPoint, trackFrame } from './track-paths.ts';
import { raceTrack } from './race-tracks.ts';
import { minimapGraph } from './course-minimap.ts';
import { COURSE_RUNTIMES } from './course-runtimes.ts';
import { sampleRoute, routeLength } from './course-route-frame.ts';
import { groundAt } from './course-items.ts';
import { SKY_SPIRAL } from './sky-track.ts';
import type { CourseRuntime } from './course-race.ts';
import { navigationFrame } from './navigation-frame.ts';

interface Point { x: number; y: number }
interface Driver { id: string; distance: number; x?: number }
type Gap = readonly [number, number];
const NS = 'http://www.w3.org/2000/svg';
const STEP = 16, SECTOR = 100;
const kinds = ['road','flight','upper','jump','caps'] as const;
type Geometry = Record<typeof kinds[number],string>;
const empty = (): Geometry => ({ road:'',flight:'',upper:'',jump:'',caps:'' });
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
  const n=Math.ceil((to-from)/STEP);
  return 'M'+Array.from({length:n+1},(_,i)=>coord(at(from+(to-from)*i/n))).join(' L');
}
/** Split the road at physics-authored gaps; no background-colour masking. */
function addRoad(out:Geometry,at:(d:number)=>Point,length:number,gaps:readonly Gap[]) {
  let start=0;
  for(const [from,to] of [...gaps].sort((a,b)=>a[0]-b[0])) {
    out.road+=span(at,start,from);
    out.jump+=span(at,from,to);
    for(const end of [from,to]) {
      const p=at(end), a=at(Math.max(0,end-2)), b=at(Math.min(length,end+2));
      const dx=b.x-a.x, dy=b.y-a.y, size=Math.hypot(dx,dy)||1;
      const nx=-dy/size*18, ny=dx/size*18;
      out.caps+=`M${coord({x:p.x-nx,y:p.y-ny})} L${coord({x:p.x+nx,y:p.y+ny})}`;
    }
    start=to;
  }
  out.road+=span(at,start,length);
}
/** Derived path strings only; the physics track/graph is the sole authored geometry. */
function finiteGeometry(id:string):Geometry {
  const cached=finiteCache.get(id);
  if(cached) return cached;
  const out=empty(), graph=minimapGraph(id);
  if(graph) {
    for(const edge of graph.edges) {
      const length=routeLength(graph,edge.id);
      const at=(d:number):Point=>{const p=sampleRoute(graph,edge.id,d).point;return {x:p[0],y:p[2]};};
      if(edge.mode==='flight') out.flight+=span(at,0,length);
      else addRoad(out,at,length,COURSE_RUNTIMES[id]?.spec.noRoad[edge.id]??[]);
    }
  } else {
    const track=raceTrack(id)!;
    const at=(d:number)=>classicPoint(id,d);
    addRoad(out,at,track.length,track.sections.filter(s=>s.type==='gap').map(s=>[s.from,s.to] as const));
    if(id==='spiral') out.upper=span(at,(SKY_SPIRAL.start+SKY_SPIRAL.end)/2,SKY_SPIRAL.end);
  }
  finiteCache.set(id,out);
  return out;
}

export function createNearbyRouteMap(id:string,streaming:boolean) {
  const element=make('g',{class:'route-nearby','aria-hidden':'true',display:'none'});
  const guide=make('path',{class:'route-navigation-guide',d:'M12 40H22 M90 40H100 M12 76H22 M90 76H100 M52 7L56 3L60 7',fill:'none'});
  const world=make('g',{class:'route-navigation-world'});
  const paths=kinds.map(kind=>make('path',{class:`route-navigation-${kind}`,fill:'none','vector-effect':'non-scaling-stroke'}));
  world.append(...paths);
  element.append(guide,world);
  const graph=minimapGraph(id);
  let sector:number|undefined, geometry:Geometry|undefined;
  let lastHeading:Point={x:0,y:-1};
  function pose(driver:Driver,course?:CourseRuntime) {
    const lateral=driver.x??0;
    if(graph) {
      const travel=course?.cars.get(driver.id)?.travel;
      const at=travel?{edgeId:travel.currentEdgeId,localS:travel.localS}:groundAt(graph,driver.distance);
      const f=sampleRoute(graph,at.edgeId,at.localS);
      return {point:{x:f.point[0]+f.right[0]*lateral,y:f.point[2]+f.right[2]*lateral},direction:{x:f.forward[0],y:f.forward[2]}};
    }
    const f=trackFrame(id,driver.distance,streaming);
    return {point:{x:f.point.x+f.right[0]*lateral,y:f.point.z+f.right[2]*lateral},direction:{x:f.forward[0],y:f.forward[2]}};
  }
  return {
    element,
    setVisible(visible:boolean){write(element,'display',visible?'inline':'none');},
    update(drivers:readonly Driver[],course?:CourseRuntime) {
      const you=drivers.find(d=>d.id==='YOU');
      if(!you){write(world,'visibility','hidden');return null;}
      write(world,'visibility','visible');
      const nextSector=Math.floor(you.distance/SECTOR);
      if(!geometry||(streaming&&nextSector!==sector)) {
        sector=nextSector;
        geometry=streaming?{...empty(),road:span(d=>classicPoint(id,d,true),Math.max(0,nextSector*SECTOR-450),nextSector*SECTOR+950)}:finiteGeometry(id);
        kinds.forEach((kind,i)=>write(paths[i],'d',geometry![kind]));
      }
      const player=pose(you,course);
      if(Math.hypot(player.direction.x,player.direction.y)>1e-6) lastHeading=player.direction;
      const frame=navigationFrame(player.point,lastHeading);
      write(world,'transform',frame.transform);
      return (driver:Driver)=>driver.id==='YOU'?frame.project(player.point):frame.project(pose(driver,course).point);
    },
  };
}

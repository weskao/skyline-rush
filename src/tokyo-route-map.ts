import { SHORTCUT_DASH } from './minimap-shortcuts.ts';
import { TOKYO_SHORTCUTS, tokyoShortcutFrame, tokyoDriverFrame } from './tokyo-shortcuts.ts';
import { TOKYO_TOWER } from './tokyo-layout.ts';
import { RACE_TRACKS } from './race-tracks.ts';
import { overviewFit, trackFrame, trackPoint } from './track-paths.ts';
import { sampleRoadSpan, spanPath, type RoadSpan } from './navigation-road-progress.ts';

interface Point { x:number; y:number }
type Project = (x:number, z:number) => Point;
const metres: Project = (x,z) => ({x,y:z});
let overview: Project | undefined;
function fullProjection(): Project {
  if (!overview) {
    const route = RACE_TRACKS.tokyo;
    const fit = overviewFit(Array.from({length:128}, (_,i) => {
      const p = trackPoint('tokyo', i * route.length / 127);
      return {x:p.x,y:-p.z};
    }), 'world-tour');
    overview = (x,z) => {
      const p = fit({x,y:-z});
      return {x:p.x*100,y:p.y*100};
    };
  }
  return overview;
}

export function branchMarker(id:string | undefined, at:number) {
  if (!id) return;
  const p = tokyoDriverFrame(id,at)?.point;
  return p && fullProjection()(p.x,p.z);
}

function geometry(nearby:boolean) {
  const project = nearby ? metres : fullProjection();
  const route = RACE_TRACKS.tokyo;
  const main = (at:number) => {
    const p = trackPoint('tokyo',at);
    return project(p.x,p.z);
  };
  const spans:RoadSpan[] = [];
  let station = 0;
  const branches = TOKYO_SHORTCUTS.map(road => {
    const at = (d:number) => {
      const p = tokyoShortcutFrame(road,d).point;
      return project(p.x,p.z);
    };
    const branch = sampleRoadSpan(at,road.from,road.to,road.id);
    spans.push(sampleRoadSpan(main,station,road.from), sampleRoadSpan(main,road.from,road.to,'main-'+road.id), branch);
    station = road.to;
    return {id:road.id, d:spanPath(branch), label:at((road.from+road.to)/2)};
  });
  spans.push(sampleRoadSpan(main,station,route.length));
  const charges = route.sections.filter(s=>s.type==='boost-tunnel').map(s=>spanPath(sampleRoadSpan(main,s.from,s.to)));
  const works = spanPath(sampleRoadSpan(main,3120,4590));
  const tower = trackFrame('tokyo',TOKYO_TOWER.at);
  const foot = project(tower.point.x-tower.right[0]*TOKYO_TOWER.offset,tower.point.z-tower.right[2]*TOKYO_TOWER.offset);
  return {branches,charges,works,foot,spans};
}
const cached = new Map<boolean,ReturnType<typeof geometry>>();
export function tokyoMapGeometry(nearby:boolean) {
  let data = cached.get(nearby);
  if (!data) {data=geometry(nearby); cached.set(nearby,data);}
  return data;
}

export function tokyoMapFeatures(nearby:boolean, svg:(tag:string,attrs:Record<string,string>)=>SVGElement) {
  const {branches,charges,works,foot} = tokyoMapGeometry(nearby);
  const group = svg('g',{class:'route-tokyo-features','aria-hidden':'true'});
  const path = (kind:string,d:string) => svg('path',{class:'route-tokyo-'+kind,d,fill:'none','vector-effect':'non-scaling-stroke'});
  group.append(path('works',works),...charges.map(d=>path('charge',d)));
  for (const {id,d,label} of branches) {
    const line = path('shortcut',d);
    line.setAttribute('data-branch',id);
    line.setAttribute('class','route-tokyo-shortcut route-shortcut');
    line.setAttribute('stroke-dasharray',SHORTCUT_DASH);
    group.append(line);
    if (!nearby) {
      const text = svg('text',{x:String(label.x+2.5),y:String(label.y-1.2),class:'route-tokyo-label'});
      text.textContent=id;
      group.append(text);
    }
  }
  const tower = path('tower','M-2.2 0Q-.4 -2 0 -6Q.4 -2 2.2 0M-1.1 -2H1.1M-.7 -3.8H.7');
  tower.setAttribute('transform',`translate(${foot.x} ${foot.y}) scale(${nearby?8:1})`);
  group.append(tower);
  return group;
}

/** Retain the actual fork after rejoining, including when switching between HUD scopes. */
export function tokyoBranchHistory() {
  const taken = new Set<string>();
  let previous = 0;
  return (distance:number,id?:string) => {
    if (distance < previous) for (const s of TOKYO_SHORTCUTS) if (distance < s.to) taken.delete(s.id);
    if (id) taken.add(id);
    previous=distance;
    return (edge:string) => (!edge || (edge.startsWith('main-') ? !taken.has(edge.slice(5)) : taken.has(edge))) ? distance : 0;
  };
}

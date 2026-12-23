import type { Box3 } from 'three';
import { SCENERY_CHUNK_METRES, clearOfRoad, propParts, PROP_REACH } from './world-tour-scenery.js';

type Slot = {side:number;distance:number;kind:string;offset:number;size:number;slot:number};
type Test = (item:Slot)=>boolean;

// Authored views that stay as they are: the Office lawn, the city gate plaza, the temple market and the river rail.
const OPEN_VIEWS = [[850,1740,-1],[1890,2215,1],[1890,2215,-1],[4900,5660,-1],[4900,5660,1],[7200,9250,1]] as const;

/** The ground box of a prop: metres along the road and out from the centre line. */
function footprint({kind,side,distance,offset,size}:Slot){
  const parts=propParts(kind), x=parts.flatMap((b:Box3)=>[side*b.min.x,side*b.max.x]);
  return {from:distance-Math.max(...parts.map((b:Box3)=>b.max.z))*size,to:distance-Math.min(...parts.map((b:Box3)=>b.min.z))*size,
    near:offset+Math.min(...x)*size,far:offset+Math.max(...x)*size};
}
const overlaps=(a:Slot,b:Slot)=>{
  const p=footprint(a),q=footprint(b);
  return a.side===b.side&&p.from<q.to&&q.from<p.to&&p.near<q.far&&q.near<p.far;
};

/**
 * The reference streets are tree-lined, but the random kit plants a tree in one slot of six and as many signals and
 * shelters. Signals keep the even 120 m blocks and shelters the odd ones; the other half become the kit's own tree.
 */
export function useTaipeiStreetTrees<T extends Slot>(plan:T[],solid:Test,cutsWall:Test):T[]{
  const items=[...plan];
  items.forEach((item,i)=>{
    const spare=item.kind==='traffic-light'?1:item.kind==='bus-stop'?0:-1;
    if(Math.floor(item.distance/SCENERY_CHUNK_METRES)%2!==spare||solid(item)||
      OPEN_VIEWS.some(([from,to,side])=>side===item.side&&item.distance>=from&&item.distance<to))return;
    const tree:T=clearOfRoad({...item,kind:'banyan'},PROP_REACH+1);
    if(!cutsWall(tree)&&!items.some(other=>other!==item&&overlaps(tree,other)))items[i]=tree;
  });
  return items;
}

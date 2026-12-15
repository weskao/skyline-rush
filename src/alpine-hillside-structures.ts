import type { Group, Object3D } from 'three';
import { terrainHeight, ALPINE_CHUTE_SCENERY_SWITCH } from './world-tour-terrain-profile.js';
import { ALPINE_RACK_FROM, ALPINE_RACK_TO } from './alpine-rack-bed.ts';

// These structural core boxes are authored at ground level. Visual placement
// may deepen their foundations; the measured collision shapes stay unchanged.
const FOUNDATION: Readonly<Record<string, readonly number[]>> = {
  'stone-wall':[0], 'maintenance-hut':[0], 'rock-cut':[3], pine:[0],
};
export const ALPINE_SIGNAL_MAST = 'Alpine signal mast footing';
export const ALPINE_SIGNAL_BASE = 'Alpine signal concrete footing';
const slopeHeight = (station: number, side: number, offset: number) =>
  terrainHeight('alpine',station,side,offset) ?? 0;

function alpineFoundationFloor(base:Object3D,station:number,lateral:number,rise:number,scale:number,signal:boolean,roundFoot=false) {
    const side=Math.sign(lateral);
    let ground = rise + .65;
    // Box meshes cover ±.5, but the shared cylinder trunk has unit radius.
    const edge=roundFoot?1.12:.5;
    for (const x of [-edge,edge]) for (const z of [-edge,0,edge]) {
      const cross = Math.abs(lateral+(base.position.x+x*base.scale.x)*scale);
      const along = station-(base.position.z+z*base.scale.z)*scale;
      ground = Math.min(ground,slopeHeight(along,side,cross));
      // Thin masts can sit between two rendered LOD rows; their footing
      // reaches the lower neighbouring section instead of hovering.
      if(signal)ground=Math.min(ground,slopeHeight(along-10,side,cross),slopeHeight(along+10,side,cross));
    }
    return Math.min(0,(ground-rise-.65)/scale);
}

export function fitAlpineHillside(group: Group, station: number, lateral: number, rise: number, finite = true) {
  const side = Math.sign(lateral), offset = Math.abs(lateral), scale = group.scale.x;
  if(finite&&group.name==='rock-cut'&&group.children[0]?.name==='Alpine granite facet'
    &&isAlpineSeatedRockFrontage(station,side)&&scale>0){
    const footing=group.children[3]!;
    const buriedTop=alpineFoundationFloor(footing,station,lateral,rise,scale,false);
    footing.scale.y=1.8;
    footing.position.y=buriedTop-footing.scale.y/2;
    for(const facet of group.children.slice(0,3)){
      const cross=Math.abs(lateral+facet.position.x*scale);
      const level=slopeHeight(station-facet.position.z*scale,side,cross);
      facet.position.y=(level-rise)/scale+facet.scale.y*.21;
    }
    return;
  }
  if (group.name === 'snowbreak') {
    const reach = 8 * scale;
    const grade = (slopeHeight(station+reach,side,offset)-slopeHeight(station-reach,side,offset))/(2*reach);
    group.rotateX(Math.atan(grade));
    return;
  }
  if(group.name==='maintenance-hut'&&scale>0){
    const piers=group.children.filter(node=>node.name==='Alpine hillside pier');
    if(piers.length){
      const slab=group.children[0]!;
      // Keep ordinary foundations in the existing draw; separate supports only on steep cuts.
      if(offset>=16&&alpineFoundationFloor(slab,station,lateral,rise,scale,false)*scale < -5.3){
        for(const pier of piers){
          const bottom=Math.min(-.15,alpineFoundationFloor(pier,station,lateral,rise,scale,false));
          pier.position.y=bottom/2;
          pier.scale.y=-bottom;
        }
        return;
      }
      group.remove(...piers);
    }
  }
  if (offset<16 || scale<=0) return;
  const signal=group.name==='signal';
  // Only structural pieces are seated on the slope. Lens order or palette
  // must never affect the fitted support or deform the visible lamps.
  const feet=signal
    ? group.children.filter(part=>part.name===ALPINE_SIGNAL_MAST||part.name===ALPINE_SIGNAL_BASE)
    : FOUNDATION[group.name]?.map(index=>group.children[index]);
  if (!feet) return;
  for(const base of feet){
    if(!base)continue;
    const floor=alpineFoundationFloor(base,station,lateral,rise,scale,signal,
      finite&&group.name==='pine'&&group.userData.alpinePineRim===true);
    const top = base.position.y+base.scale.y/2;
    base.position.y = (floor+top)/2;
    base.scale.y = top-floor;
  }
}

type Slot = {distance: number; side: number; slot: number; offset: number; kind: string};

// The original uphill and ridge views expose granite instead of giant hut foundations.
// Keep the actual anchors and neighboring isolated maintenance huts.
const ROCK_FRONTAGE_SPOTS = new Map<number,number>([
  [1008,1],[1059,-1],[1182,1],[1219,1],[1251,1],[1296,1],[1344,-1],[1388,1],
  [8623,-1],[8691,-1],[9976,-1],[10027,-1],
]);

// Existing non-solid cuts visible in uphill, rail-gallery and ridge reviews.
const EXPOSED_NATURAL_ROCKS = new Map<number,number>([
  [2298,1],[2327,1],[2380,-1],[2451,1],
  [3190,1],[3255,1],[3436,1],[3464,1],[3501,1],[3647,1],[3672,1],[3706,1],[3770,1],
  [8504,1],[8656,1],[8686,1],[9982,1],[10004,-1],
]);

export function isAlpineSeatedRockFrontage(station:number,side:number){
  const metre=Math.round(station);
  return ROCK_FRONTAGE_SPOTS.get(metre)===side||EXPOSED_NATURAL_ROCKS.get(metre)===side;
}

export function useAlpineRockFrontages<T extends Slot>(items:T[],solid:(item:T)=>boolean){
  return items.map(item=>{
    if(item.kind!=='maintenance-hut'||ROCK_FRONTAGE_SPOTS.get(Math.round(item.distance))!==item.side||solid(item))return item;
    const rock={...item,kind:'rock-cut'};
    return solid(rock)?item:rock;
  });
}

/** Fit the chute fences around the view to the peak, using two terrain rings. */
export function alpineChuteScenery<T extends Slot>(item: T, chunk: number, step: number, solid: (item:T)=>boolean) {
  const side = chunk * step < ALPINE_CHUTE_SCENERY_SWITCH ? 1 : -1;
  if(item.distance<5800||item.distance>7880||item.slot!==0||item.side!==side||solid(item))return;
  return {...item,kind:'snowbreak',offset:chunk%3===1?39:23};
}

/** A continuous rack owns the rail corridor, replacing generic disconnected stubs. */
export function alpineRackScenery<T extends Slot>(item:T, kind:string, solid:(item:T)=>boolean) {
  if(kind!=='rail-track'||item.distance<ALPINE_RACK_FROM||item.distance>=ALPINE_RACK_TO||solid(item))return;
  const uphill=item.side<0, building=uphill&&item.slot%2===0;
  return {...item,kind:uphill?(building?'maintenance-hut':'signal'):'pine',
    offset:uphill?Math.max(item.offset,building?42:34):item.offset};
}

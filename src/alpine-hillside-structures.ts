import type { Group, Object3D } from 'three';
import { terrainHeight, TERRAIN_VISTAS } from './world-tour-terrain-profile.js';
import { ALPINE_RACK_FROM, ALPINE_RACK_TO } from './alpine-rack-bed.ts';

// These structural core boxes are authored at ground level. Visual placement
// may deepen their foundations; the measured collision shapes stay unchanged.
const FOUNDATION: Readonly<Record<string, readonly number[]>> = {
  'stone-wall':[0], 'maintenance-hut':[0], 'rock-cut':[3], pine:[0], signal:[0,3],
};
const slopeHeight = (station: number, side: number, offset: number) =>
  terrainHeight('alpine',station,side,offset) ?? 0;

function alpineFoundationFloor(base:Object3D,station:number,lateral:number,rise:number,scale:number,signal:boolean) {
    const side=Math.sign(lateral);
    let ground = rise + .65;
    for (const x of [-.5,.5]) for (const z of [-.5,0,.5]) {
      const cross = Math.abs(lateral+(base.position.x+x*base.scale.x)*scale);
      const along = station-(base.position.z+z*base.scale.z)*scale;
      ground = Math.min(ground,slopeHeight(along,side,cross));
      // Thin masts can sit between two rendered LOD rows; their footing
      // reaches the lower neighbouring section instead of hovering.
      if(signal)ground=Math.min(ground,slopeHeight(along-10,side,cross),slopeHeight(along+10,side,cross));
    }
    return Math.min(0,(ground-rise-.65)/scale);
}

export function fitAlpineHillside(group: Group, station: number, lateral: number, rise: number) {
  const side = Math.sign(lateral), offset = Math.abs(lateral), scale = group.scale.x;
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
  const anchors=FOUNDATION[group.name];
  if (!anchors || offset<16 || scale<=0) return;
  for(const index of anchors){
    const base=group.children[index];
    if(!base)continue;
    const floor=alpineFoundationFloor(base,station,lateral,rise,scale,group.name==='signal');
    const top = base.position.y+base.scale.y/2;
    base.position.y = (floor+top)/2;
    base.scale.y = top-floor;
  }
}

type Slot = {distance: number; side: number; slot: number; offset: number; kind: string};

/** Fit the chute fences around the view to the peak, using two terrain rings. */
export function alpineChuteScenery<T extends Slot>(item: T, chunk: number, step: number, solid: (item:T)=>boolean) {
  const side = chunk * step < TERRAIN_VISTAS.alpine[0]!.to ? 1 : -1;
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

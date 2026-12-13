import { useTaipeiFrontages, useCoastalVerge } from './world-tour-landmark-frontage.js';
import { alpineSupersededBankProp } from './alpine-granite-terrain.ts';
import { useAlpineRockFrontages } from './alpine-hillside-structures.ts';
import { isSolidProp } from './world-tour-scenery.js';

// LOD drops decorative props, never obstacles that are solid in the road.
export function filterTourDetailPlan(id,plan,quality,finiteVisual,solidParts){
  const slots=quality===true||quality==='low'?2:quality==='medium'?3:4;
  const authored=id==='alpine'&&finiteVisual;
  const items=id==='taipei'&&finiteVisual?useTaipeiFrontages(plan,isSolidProp,slots>2)
    :id==='coastal'&&finiteVisual&&slots>2?useCoastalVerge(plan,isSolidProp)
    :authored&&slots>2?useAlpineRockFrontages(plan,isSolidProp):plan;
  return slots===4&&!authored?items:items.filter(item=>(item.slot<slots||solidParts(id,item).length)&&
    !(authored&&alpineSupersededBankProp(item.kind,item.distance)&&!solidParts(id,item).length));
}

/** Only finite medium/high scenery uses the authored static replacements. */
export function useAuthoredStaticProp(id,item,quality,finiteVisual,solidParts){
  if(!finiteVisual||quality==='low')return false;
  if(id==='taipei')return item.kind==='traffic-light'||item.kind==='scooter'
    || ((item.kind==='arcade'||item.kind==='shop')&&!solidParts(id,item).length)
    || (item.kind==='bus-stop'&&item.distance>=1000&&item.distance<1700);
  if(id==='cosmic')return item.kind==='habitat'||item.kind==='solar-panel';
  return id==='alpine'&&(item.kind==='rock-cut'||item.kind==='maintenance-hut'||item.kind==='pine')&&!solidParts(id,item).length;
}

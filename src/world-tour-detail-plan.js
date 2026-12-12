import { useTaipeiFrontages, useCoastalVerge } from './world-tour-landmark-frontage.js';
import { alpineSupersededBankProp } from './alpine-granite-terrain.ts';
import { isSolidProp } from './world-tour-scenery.js';

// LOD drops decorative props, never obstacles that are solid in the road.
export function filterTourDetailPlan(id,plan,quality,finiteVisual,solidParts){
  const slots=quality===true||quality==='low'?2:quality==='medium'?3:4;
  const items=id==='taipei'&&finiteVisual?useTaipeiFrontages(plan,isSolidProp,slots>2)
    :id==='coastal'&&finiteVisual&&slots>2?useCoastalVerge(plan,isSolidProp):plan;
  const authored=id==='alpine'&&finiteVisual;
  return slots===4&&!authored?items:items.filter(item=>(item.slot<slots||solidParts(id,item).length)&&
    !(authored&&alpineSupersededBankProp(item.kind,item.distance)&&!solidParts(id,item).length));
}

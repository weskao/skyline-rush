import { terrainHeight, propParts, PROP_REACH } from './world-tour-scenery.js';

/** Convert reachable scenery bounds into the road's collision coordinates. */
export function solidParts(id,item){
  const rise=terrainHeight(id,item.distance,item.side,item.offset),parts=[];
  for(const b of propParts(item.kind)){
    const left=item.side*item.offset+b.min.x*item.size,right=item.side*item.offset+b.max.x*item.size;
    if(right>-PROP_REACH&&left<PROP_REACH)parts.push({from:item.distance-b.max.z*item.size,to:item.distance-b.min.z*item.size,
      left,right,bottom:rise+b.min.y*item.size,top:rise+b.max.y*item.size,kind:item.kind});
  }
  return parts;
}

import { Box3 } from 'three';
import { trackFrame, trackPoint } from './track-paths.ts';
import { createSceneryKit, isSolidProp } from './world-tour-scenery.js';

// An authored plaza keeps the approach sightline to a hero landmark open: a
// roadside item drops out only if, seen from some road point of the approach,
// it sits nearer than the landmark and inside its angular width (ground plane).
// Everything else on both kerbs stays, so the street does not go empty.
export function blocksLandmark(id,l,item,endlessActive=false){
  if(!l.plaza||item.distance<l.at-l.plaza||item.distance>l.at+60)return false;
  // Taipei's porch keeps other human-scale market foreground intact.
  if(l.shelterOnly&&(item.kind!=='bus-stop'||isSolidProp(item)))return false;
  const at=(s,lateral)=>{const f=trackFrame(id,s,endlessActive);return [f.point.x+f.right[0]*lateral,f.point.z+f.right[2]*lateral];};
  const [lx,lz]=at(l.at,l.side*(l.offset||80)),[ix,iz]=at(item.distance,item.side*item.offset);
  const radius=(l.radius||30)*(l.scale||1);
  for(let s=l.at-l.plaza;s<item.distance;s+=30){
    const p=trackPoint(id,s,endlessActive),ax=lx-p.x,az=lz-p.z,bx=ix-p.x,bz=iz-p.z;
    const toLandmark=Math.hypot(ax,az),toItem=Math.hypot(bx,bz);
    if(toItem>=toLandmark)continue;
    const angle=Math.abs(Math.atan2(ax*bz-az*bx,ax*bx+az*bz));
    if(angle<Math.atan(radius/toLandmark)+Math.atan(14/toItem))return true;
  }
  return false;
}

// Keep a Taipei shelter alongside a sidewalk, and test actual world bounds:
// the generic metre thresholds can miss the ends of an angled shop frontage.
export function relocateTaipeiShelter(item, placed, blocks) {
  const kit=createSceneryKit();
  try {
    const worldBox=i=>new Box3().setFromObject(kit.place(kit.build('taipei',i.kind,i.size),
      'taipei',i.distance,i.side*i.offset));
    const neighbors=placed.filter(p=>Math.abs(p.distance-item.distance)<65).map(worldBox);
    for (const side of [item.side,-item.side]) for(const delta of [0,-6,6,-12,12,-18,18]){
      const candidate={...item,side,distance:item.distance+delta};
      if(blocks(candidate)||isSolidProp(candidate))continue;
      const bounds=worldBox(candidate);
      if(!neighbors.some(box=>box.intersectsBox(bounds)))return candidate;
    }
    return item;
  } finally { kit.dispose(); }
}

/** Clear decorative jetties from the exposed inland cliff, not the water side. */
export function useCoastalHeadlandVerge(plan,solid){
  return plan.filter(item=>!(item.kind==='pier' && item.side===-1 &&
    item.distance>=2900 && item.distance<4700 && !solid(item)));
}

import type { Group } from 'three';
import type { SkyPoint, Vec3 } from './sky-track.ts';

export const COASTAL_SEA_LEVEL = -33;
export const COASTAL_OUTER_BANK = 92;

/** At the offshore toe of the cliff, not on the road-relative hillside. */
export function placeCoastalSpray(group:Group, point:SkyPoint, right:Vec3, lateral:number):void {
  const cross=Math.max(lateral,COASTAL_OUTER_BANK+9*group.scale.x);
  group.position.set(point.x+right[0]*cross,COASTAL_SEA_LEVEL+.03,point.z+right[2]*cross);
  group.rotation.set(0,Math.atan2(-right[2],right[0]),0);
}

/** Keep both streamed ships and the reusable moving hull tied to the ocean,
 * not to the banked road-frame elevation at an offshore position. */
export function anchorCoastalWaterDetail(group:Group,point:SkyPoint,right:Vec3,lateral:number):boolean {
  if (group.name==='sea-spray') {
    placeCoastalSpray(group,point,right,lateral);
    return true;
  }
  if (group.name!=='ship' && group.name!=='motion:ship') return false;
  group.position.set(point.x+right[0]*lateral,COASTAL_SEA_LEVEL-.18*group.scale.y,point.z+right[2]*lateral);
  group.rotation.set(0,Math.atan2(-right[2],right[0]),0);
  return true;
}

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

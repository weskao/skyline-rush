import { COASTAL_CAPE_LIFT } from './coastal-cape-terrace.ts';

/** Mount persistent landmarks in the streamed race frame without moving colliders. */
export function placeWorldTourLandmarks(group,id,pose,origin,finiteDetails){
  for(const hero of group.children){
    const entry=hero.userData.entry;
    const rise=id==='coastal'&&entry.kind==='lighthouse'&&finiteDetails?COASTAL_CAPE_LIFT:0;
    pose(hero,id,entry.at,entry.side*(entry.offset||80),rise,origin);
    // Optional yaw turns the facade toward the camera's sightline.
    hero.rotateY(-entry.side*Math.PI*.5+(entry.yaw||0));
    hero.scale.setScalar(entry.scale||1);
  }
}

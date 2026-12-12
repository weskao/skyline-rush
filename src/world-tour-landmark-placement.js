import { COASTAL_LOW_LIGHTHOUSE_OFFSET, terrainHeight } from './world-tour-terrain-profile.js';
import { makeLandmark } from './world-tour-landmarks.js';
import { mergeStaticMeshes } from './world-tour-batching.ts';
import { COASTAL_SEA_LEVEL } from './coastal-waterline.ts';
import { trackPoint } from './track-paths.ts';
import { COASTAL_CAPE_LIFT } from './coastal-cape-terrace.ts';

/** Mount persistent landmarks in the streamed race frame without moving colliders. */
export function placeWorldTourLandmarks(group,id,pose,origin,finiteDetails,lowCape=false,allowDetailedMount=true){
  for(const hero of group.children){
    const entry=hero.userData.entry;
    // The detailed exterior service ring is a landmark, not a driveable or scored gate.
    const mount=(finiteDetails&&allowDetailedMount?entry.detailedMount:null)??entry;
    if(id==='taipei')hero.userData.gateUplight?.(finiteDetails);
    const lighthouse=id==='coastal'&&entry.kind==='lighthouse';
    const simple=lighthouse&&lowCape;
    const offset=simple?COASTAL_LOW_LIGHTHOUSE_OFFSET:mount.offset||80;
    const rise=simple?terrainHeight(id,mount.at,mount.side,offset,true):lighthouse&&finiteDetails?COASTAL_CAPE_LIFT:mount.rise||0;
    pose(hero,id,mount.at,mount.side*offset,rise,origin);
    if(id==='coastal'&&entry.kind==='arch'&&finiteDetails)hero.position.y=COASTAL_SEA_LEVEL-trackPoint(id,origin,true).y;
    // Optional yaw turns the facade toward the camera's sightline.
    hero.rotateY(-mount.side*Math.PI*.5+(mount.yaw||0));
    hero.scale.setScalar(mount.scale||1);
  }
}

/** Swap the offshore LOD visual without discarding other persistent landmarks. */
export function syncCoastalSeaArch(group, natural, materials, theme){
  const old=group.children.find(o=>o.userData.entry?.kind==='arch');
  if(!old||(old.name==='World Tour landmark: coastal-sea-arch')===natural)return false;
  const entry=old.userData.entry;
  const body=makeLandmark(natural?'coastal-sea-arch':'arch',theme);
  mergeStaticMeshes(body);
  old.traverse(o=>{
    if(!o.isMesh)return;
    o.material.dispose();
    const i=materials.indexOf(o.material);
    if(i>=0)materials.splice(i,1);
    if(o.userData.ownGeometry)o.geometry.dispose();
  });
  old.removeFromParent();
  body.userData.entry=entry;
  body.traverse(o=>{if(o.isMesh)materials.push(o.material);});
  group.add(body);
  return true;
}

import * as THREE from 'three';
import { trackFrame } from './track-paths.ts';
import { fitCoastalFoundations } from './coastal-foundations.ts';
import { anchorCoastalWaterDetail } from './coastal-waterline.ts';
import { fitAlpineHillside } from './alpine-hillside-structures.ts';

export function createWorldTourPropPlacement(){
  const basis=new THREE.Matrix4(),right=new THREE.Vector3(),up=new THREE.Vector3(),forward=new THREE.Vector3();
  function place(group, trackId, distance, lateral, rise = 0, finiteDetails = true) {
    const f=trackFrame(trackId,distance,true),p=f.point;
    if(finiteDetails&&trackId==='coastal'&&anchorCoastalWaterDetail(group,p,f.right,lateral))return group;
    right.fromArray(f.right);up.fromArray(f.up);forward.fromArray(f.forward).negate();
    basis.makeBasis(right,up,forward);
    group.position.set(p.x+f.right[0]*lateral+f.up[0]*rise,
      p.y+f.right[1]*lateral+f.up[1]*rise,
      p.z+f.right[2]*lateral+f.up[2]*rise);
    group.quaternion.setFromRotationMatrix(basis);
    // The heritage model faces +X. East and west frontages both face the road.
    if(trackId==='taipei'&&group.name==='heritage-arcade'&&lateral>0)group.rotateY(Math.PI);
    // Market reference 04 keeps the upper shop windows facing the street. Turn only these
    // two known deep plots; the shared shop projects 12 m forward in its native frame.
    const streetFace=Math.round(distance);
    if(finiteDetails&&trackId==='taipei'&&group.userData.authoredMarketShop&&lateral<0&&
      (streetFace===5594||streetFace===6073)&&-lateral-12*group.scale.x>=18.66)group.rotateY(Math.PI/2);
    if(trackId==='alpine')fitAlpineHillside(group,distance,lateral,rise,finiteDetails);
    else if(trackId==='coastal')fitCoastalFoundations(group,distance,lateral,rise);
    return group;
  }
  return place;
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Group, Matrix4, Vector3 } from 'three';
import { trackFrame } from '../src/track-paths.ts';
import { makeLandmark } from '../src/world-tour-landmarks.js';
import { placeWorldTourLandmarks } from '../src/world-tour-landmark-placement.js';
import { WORLD_THEMES } from '../src/world-tour-themes.js';

test('the finite detailed exterior ring sits right of the road beyond the chase view’s foreground',()=>{
  const theme=WORLD_THEMES.cosmic;
  const entry=theme.landmarks.find(l=>l.kind==='cosmic-gate');
  const group=new Group(),gate=makeLandmark(entry.kind,theme);
  gate.userData.entry=entry;
  group.add(gate);
  const right=new Vector3(),up=new Vector3(),back=new Vector3(),matrix=new Matrix4();
  const pose=(o,id,at,x,y)=>{
    const f=trackFrame(id,at,true);
    right.fromArray(f.right);up.fromArray(f.up);back.fromArray(f.forward).negate();
    o.position.set(f.point.x,f.point.y,f.point.z).addScaledVector(right,x).addScaledVector(up,y);
    o.quaternion.setFromRotationMatrix(matrix.makeBasis(right,up,back));
    o.userData.mount=[at,x,y];
  };
  try{
    placeWorldTourLandmarks(group,'cosmic',pose,4000,true);
    const [at,x]=gate.userData.mount;
    assert.ok(at>4120&&at<4280,'ring stays ahead of the 4.120 km reference camera');
    assert.ok(x>50,'right-side ring stays away from the racing lane');
    const bounds=new Box3().setFromObject(gate);
    for(let s=at-100;s<=at+100;s+=2){
      const p=trackFrame('cosmic',s,true).point;
      const dx=Math.max(bounds.min.x-p.x,0,p.x-bounds.max.x);
      const dz=Math.max(bounds.min.z-p.z,0,p.z-bounds.max.z);
      assert.ok(Math.hypot(dx,dz)>14.5,`exterior ring touches reserved clearance at ${s} m`);
    }
    placeWorldTourLandmarks(group,'cosmic',pose,4000,false);
    assert.deepEqual(gate.userData.mount,[entry.at,entry.side*entry.offset,0]);
    assert.equal(gate.scale.x,entry.scale);
    // Keep the calibrated camera’s Home landmark mount even at high quality.
    placeWorldTourLandmarks(group,'cosmic',pose,4000,true,false,false);
    assert.deepEqual(gate.userData.mount,[entry.at,entry.side*entry.offset,0]);
    assert.equal(gate.scale.x,entry.scale);
  }finally{gate.traverse(o=>o.isMesh&&o.material.dispose());}
});

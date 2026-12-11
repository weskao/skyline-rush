import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Three from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { gtDoorPose, partitionGtDoor, createGtDoorPreview } from '../src/roadster-doors.ts';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { doorAperture, gtFit } from '../src/roadster-door-aperture.ts';

test('Vantaire GT door swings outward from its front edge without lifting toward the roof',()=>{
 for(const side of [-1,1]){
  const closed=gtDoorPose(side,0),open=gtDoorPose(side,1);
  const p=new Three.Vector3(side*1.06,.66,.8);
  const after=p.clone().sub(closed.position).applyQuaternion(open.quaternion).add(open.position);
  assert.ok(after.x*side>1.8,'the leaf swings out from the front pillar');
  assert.ok(Math.abs(after.y-p.y)<.01 && Math.abs(open.position.z-closed.position.z)<.01,'no upward lift or mobile hinge');
  assert.ok(after.z<p.z,'trailing edge arcs forward around its front hinge');
 }
});
test('both packaged GT shells supply real seat-height door apertures, restored when closed',async()=>{
 const e=MODEL_MANIFEST['crimson-gt'];
 for(const url of [e.url,e.lods[0].url]){
  const {scene}=await parseGlb(readFileSync(new URL('../public/'+url,import.meta.url)));
  const body=scene.getObjectByName('body');
  body.updateMatrix();
  const original=body.geometry;
  const {shell,left,right}=partitionGtDoor(original,body.matrix);
  assert.ok(left.getAttribute('position').count>240 && right.getAttribute('position').count>240,url);
  for(const g of [shell,left,right])g.dispose();
  const handles = ['l', 'r'].map(side => scene.getObjectByName(`door_handle_${side}`));
  assert.ok(handles.every(handle => handle?.isMesh), `${url} ships both pulls and shut lines`);
  const point = new Three.Vector3();
  for (const [i, handle] of handles.entries()) {
   handle.updateMatrix();
   const positions = handle.geometry.attributes.position;
   const planes = doorAperture(i === 0 ? -1 : 1, gtFit);
   for (let vertex = 0; vertex < positions.count; vertex++) {
    point.fromBufferAttribute(positions, vertex).applyMatrix4(handle.matrix);
    assert.ok(planes.every(plane => plane(point) > 0), `${url} trim must stay within its moving leaf`);
   }
  }
  const rest = handles.map(handle => handle.position.clone());
  const controller=createGtDoorPreview();
  try{
   controller.update(scene,[body],1);
   assert.notEqual(body.geometry,original);
   assert.ok(scene.getObjectByName('Vantaire GT left door hinge'));
   assert.ok(scene.getObjectByName('Vantaire GT right door hinge'));
   for (const [i, side] of ['left', 'right'].entries()) {
     assert.equal(handles[i].parent, scene.getObjectByName(`Vantaire GT ${side} door hinge`));
   }
   controller.update(scene,[body],0);
   assert.equal(body.geometry,original);
   assert.equal(scene.getObjectByName('Vantaire GT left door hinge'),undefined);
   for (const [i, handle] of handles.entries()) {
     assert.equal(handle.parent, scene);
     assert.ok(handle.position.distanceTo(rest[i]) < 1e-6);
   }
  } finally {controller.dispose();}
 }
});

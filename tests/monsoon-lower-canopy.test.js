import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, InstancedMesh, MeshBasicMaterial, Matrix4 } from 'three';

test('jungle lower foliage is bounded to some nearby entry/ridge trees and keeps the path open',async()=>{
 const {monsoonLowerCrown}=await import('../src/courses/monsoon-lower-canopy.ts');
 const sample={metres:560,lateral:29,height:28,clearance:0,slot:1,fig:false};
 const crown=monsoonLowerCrown(sample);
 assert.ok(crown&&crown.drop>5&&crown.spread>1);
 assert.ok(sample.height-crown.drop>=14);
 for(const input of [{metres:4000},{lateral:130},{clearance:.3},{slot:3},{fig:true}]){
  assert.equal(monsoonLowerCrown({...sample,...input}),undefined);
 }
 assert.ok(monsoonLowerCrown({...sample,metres:10560}));
});

test('switching Low and detail restores original canopy matrices without new mesh or slots',async()=>{
 const {makeMonsoonCanopyToggle}=await import('../src/courses/monsoon-lower-canopy.ts');
 const box=new BoxGeometry(),mat=new MeshBasicMaterial(),mesh=new InstancedMesh(box,mat,2);
 const original=new Matrix4().makeTranslation(0,20,0),near=new Matrix4().makeTranslation(0,14,0),read=new Matrix4();
 mesh.setMatrixAt(0,original);
 const toggle=makeMonsoonCanopyToggle(mesh,[{index:0,matrix:near}]);
 const bounds=mesh.boundingSphere;
 assert.ok(bounds&&bounds.radius>10);
 toggle(true); mesh.getMatrixAt(0,read);assert.ok(read.equals(near));
 const previousVersion=mesh.instanceMatrix.version;toggle(true);assert.equal(mesh.instanceMatrix.version,previousVersion);
 toggle(false);mesh.getMatrixAt(0,read);assert.ok(read.equals(original));
 assert.equal(mesh.boundingSphere,bounds);
 assert.equal(mesh.count,2);assert.equal(mesh.geometry,box);
 box.dispose();mat.dispose();
});

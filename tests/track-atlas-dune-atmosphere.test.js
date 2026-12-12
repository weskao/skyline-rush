import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, BoxGeometry } from 'three';
import { duneDaylightMix } from '../src/courses/dune-atmosphere.ts';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';

test('Dune keeps its opening dust sky then clears gradually before the flight branch',()=>{
 const active=s=>duneDaylightMix('dune-tempest','track',false,'high',s);
 assert.equal(active(0),0);
 assert.equal(active(2800),0);
 assert.equal(active(2820),0);
 assert.equal(active(3150),.5);
 assert.ok(active(3186)>.5&&active(3186)<.75);
 assert.equal(active(3480),1);
 assert.equal(active(5000),1);
 assert.equal(active(13950),1);
 let previous=0;
 for(let m=2820;m<=3480;m+=5){const v=active(m); assert.ok(v>=previous&&v-previous<.012); previous=v;}
 for(const args of [
  ['dune-tempest','night',false,'high',4100],['dune-tempest','track',true,'high',4100],
  ['dune-tempest','track',false,'low',4100],['dune-tempest','track',false,'high',NaN],
  ['canyon','track',false,'high',4100]
 ]) assert.equal(duneDaylightMix(...args),0);
});

test('Dune haze lives on the existing sky mesh and clears its uniform on course or preset switches',()=>{
 const scene=new Scene(), box=new BoxGeometry();
 const {sky,updateSky}=createClassicBackdrop(scene,box,()=>{});
 try{
  const clear=sky.material.uniforms.duneClear;
  assert.equal(scene.children.length,5);
  assert.equal(sky.material.depthWrite,false);
  updateSky('dune-tempest','track',false,'high',0,3150);
  assert.equal(clear.value,.5);
  updateSky('dune-tempest','track',false,'high',0,3950);
  assert.equal(clear.value,1);
  updateSky('dune-tempest','night',false,'high',0,3950);
  assert.equal(clear.value,0);
  updateSky('dune-tempest','track',false,'high',0,3950);
  updateSky('cosmic','track',false,'high',2,3950);
  assert.equal(clear.value,0);
  assert.equal(sky.material.uniforms.duneClear,clear);
 } finally {
  for(const obj of scene.children){if(obj.geometry!==box)obj.geometry.dispose();obj.material.dispose();}
  box.dispose();
 }
});

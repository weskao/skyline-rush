import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,BoxGeometry} from 'three';
import {createClassicBackdrop} from '../src/classic-backdrop.ts';
import {DUNE_REDUCED_RING_DUST_GLSL,duneReducedRingDust} from '../src/courses/dune-atmosphere.ts';

const id='dune-tempest', edge='stone-ring-corridor';
const at=(localS)=>({currentEdgeId:edge,localS,finished:false});
const mix=(localS)=>duneReducedRingDust(id,'track',false,'high',at(localS));

test('Dune retains a reduced-motion stone-ring haze only inside its authored weather corridor',()=>{
  assert.equal(mix(457),0);
  assert.equal(mix(498),.5);
  assert.ok(mix(538)>.99);
  assert.equal(mix(550),1);
  assert.equal(mix(581),1);
  assert.equal(mix(604),1);
  assert.equal(mix(656.5),.5);
  assert.equal(mix(709),0);
  for(const args of [
    [id,'track',false,'high'], [id,'track',false,'high',at(NaN)],
    [id,'track',true,'high',at(551)], [id,'track',false,'low',at(551)],
    [id,'rain',false,'high',at(551)], ['canyon','track',false,'high',at(551)],
    [id,'track',false,'high',{...at(551),finished:true}],
    [id,'track',false,'high',{...at(551),currentEdgeId:'sandstorm-climb'}],
  ]) assert.equal(duneReducedRingDust(...args),0);
  assert.doesNotMatch(DUNE_REDUCED_RING_DUST_GLSL,/\b(?:time|clock)\b/,
    'the reduced-motion alternative must not animate by wall clock');
});

test('the stone-ring cue reuses the opaque sky draw and never leaks into the normal path',()=>{
  const scene=new Scene(),box=new BoxGeometry(),{sky,updateSky}=createClassicBackdrop(scene,box,()=>{});
  const uniform=sky.material.uniforms.duneRingDust;
  const skyTime=sky.material.uniforms.time;
  const size=scene.children.length;
  assert.equal(sky.material.transparent,false);
  assert.equal(sky.material.depthWrite,false);
  updateSky(id,'track',false,'medium',0,9235,null,at(551));
  assert.equal(uniform.value,1);
  updateSky(id,'track',false,'medium',0,7525,null,at(551));
  assert.equal(uniform.value,1,'the exact authored edge does not move when a shortcut saves travelled metres');
  updateSky(id,'track',false,'high',8,9235,null);
  assert.equal(skyTime.value,8);
  assert.equal(uniform.value,0,'normal motion, including time zero, keeps the original art');
  updateSky(id,'track',false,'high',0,9235,null);
  assert.equal(uniform.value,0);
  updateSky('canyon','track',false,'high',0,500,null);
  assert.equal(uniform.value,0);
  assert.equal(scene.children.length,size);
  for(const obj of scene.children){if(obj.geometry!==box)obj.geometry.dispose();obj.material.dispose();}
  box.dispose();
});

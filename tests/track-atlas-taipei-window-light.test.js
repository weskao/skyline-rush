import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { setTaipeiWindowLight } from '../src/taipei-window-light.ts';

test('Taipei window light changes only the two dedicated opaque material tints',()=>{
 const window=new MeshStandardMaterial({color:'#557477'});
 try {
  setTaipeiWindowLight(window,'#557477');
  assert.ok(window.emissiveIntensity>0 && window.emissiveIntensity<.35);
  assert.ok(window.emissive.r>window.emissive.b);
  assert.equal(window.transparent,false);
  assert.equal(window.emissiveMap,null);
  const road=new MeshStandardMaterial({color:'#394044'});
  setTaipeiWindowLight(road,'#394044');
  assert.equal(road.emissive.getHex(),0);
  assert.equal(road.color.getHexString(),'394044');
  road.dispose();
 } finally {window.dispose();}
});

test('arcade and shop glazing keep all original boxes and share one material per window family',()=>{
 const kit=createSceneryKit();
 try{
  const a=kit.build('taipei','arcade',1), b=kit.build('taipei','shop',1);
  const windowBlocks=group=>group.children.filter(o=>o.material.emissive?.getHex());
  const glazingA=windowBlocks(a), glazingB=windowBlocks(b);
  assert.equal(glazingA.length,6);
  assert.equal(glazingB.length,9);
  assert.equal(new Set(glazingA.map(w=>w.material)).size,1);
  assert.equal(new Set(glazingB.map(w=>w.material)).size,1);
  assert.equal(a.children.length,20);
  assert.equal(b.children.length,14);
  for(const win of [...glazingA,...glazingB]) assert.ok(win.isMesh&&win.material.depthWrite);
 }finally{kit.dispose();}
});

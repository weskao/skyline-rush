import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Scene } from 'three';
import { atlasCloudStructure, createClassicBackdrop } from '../src/classic-backdrop.ts';

test('finite Monsoon track keeps a dedicated overcast sky in the shared dome and leaves Low untouched',()=>{
 const selector=(id,preset,quality,endless=false)=>atlasCloudStructure(id,preset,endless,quality);
 const kind=selector('monsoon-ruins','track','high');
 assert.equal(kind,6);
 assert.equal(selector('monsoon-ruins','track','medium'),kind);
 assert.equal(selector('monsoon-ruins','track','low'),0);
 assert.equal(selector('monsoon-ruins','track','high',true),0);
 assert.equal(selector('monsoon-ruins','sunset','high'),0);
 assert.equal(selector('stormline-megacity','track','high'),5);
 assert.equal(selector('frostbite-canyon','track','high'),3);
 const scene=new Scene(), geom=new BoxGeometry();
 try {
  const {sky}=createClassicBackdrop(scene,geom,()=>{});
  assert.ok(sky.material.fragmentShader.includes('monsoonOvercast'));
  assert.ok(sky.material.fragmentShader.includes('monsoonCloudDeck'));
  assert.equal(scene.children.filter(o=>o.material===sky.material).length,1);
 } finally {
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  geom.dispose();
 }
});

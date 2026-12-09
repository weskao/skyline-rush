import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';

test('disposing Frostbite frees shared sources and GPU instance buffers exactly once',()=>{
  const scene=new THREE.Scene();
  const race=createFrostbiteRaceScene(scene);
  const snapshot=new Map();
  race.group.traverse(object=>{
    if(!object.isInstancedMesh)return;
    snapshot.set(object,0);
    object.addEventListener('dispose',()=>snapshot.set(object,snapshot.get(object)+1));
  });
  assert.ok(snapshot.size>=3);
  assert.ok([...snapshot.keys()].some(mesh=>mesh.name==='edge-reflectors'));
  const material=race.group.getObjectByName('race-road').material;
  let sharedRoadDisposed=0;
  material.addEventListener('dispose',()=>sharedRoadDisposed++);
  race.update(4000,'high');
  race.dispose();
  race.dispose();
  assert.ok([...snapshot.values()].every(events=>events===1));
  assert.equal(sharedRoadDisposed,1);
  race.update(6000,'high');
  assert.equal(race.group.parent,null);
  assert.equal(race.group.visible,false);
});

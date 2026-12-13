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

test('disjoint Frostbite tiles share one immutable grid while retaining their own terrain and lifetime',()=>{
  const scene=new THREE.Scene(),world=createFrostbiteRaceScene(scene);
  try{
    const tiles=[];
    world.group.traverse(m=>{
      if(m.name==='canyon-terrain' && m.geometry.index.count===2400 && m.geometry.attributes.position.count===441)tiles.push(m.geometry);
    });
    assert.equal(tiles.length,66,'all undecorated terrain tiles are unchanged');
    assert.equal(new Set(tiles.map(g=>g.index)).size,1,'reuses the 2,400 untouched grid indices');
    assert.equal(new Set(tiles.map(g=>g.attributes.uv)).size,1,'reuses the UV grid');
    assert.equal(new Set(tiles.map(g=>g.attributes.position)).size,tiles.length,'independent heights and world positions');
    assert.equal(new Set(tiles.map(g=>g.attributes.normal)).size,tiles.length,'position-specific normals are independent');
    assert.notDeepEqual(tiles[0].attributes.position.array,tiles[1].attributes.position.array);
    assert.equal(Math.min(...tiles[0].attributes.uv.array),0,'cliff UV marking cannot mutate the common plain-tile UVs');
    assert.equal(Math.max(...tiles[0].attributes.uv.array),1);
    const grid=tiles[0].index,uv=tiles[0].attributes.uv; let released=0;
    for(const g of tiles)g.addEventListener('dispose',()=>released++);
    world.update(1000,'high');world.update(7000,'medium');world.update(13000,'low');
    assert.ok(tiles.every(g=>g.index===grid && g.attributes.uv===uv));
    assert.equal(released,0,'culling and quality changes cannot release a shared grid');
    world.dispose();world.dispose();
    assert.equal(released,tiles.length);
  }finally{world.dispose();}
});

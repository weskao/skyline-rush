import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { createWorldTourScene } from '../src/world-tour-scene.js';

test('Cosmic streamed station and docking meshes release only their own instance buffers',()=>{
  const scene=new Scene(),tour=createWorldTourScene(scene);
  const move=(metres,quality)=>tour.update('cosmic',metres,quality,RACE_TRACKS.cosmic.sections);
  const stage='Cosmic orbital station outer shell',dock='Cosmic docking bay frames';
  const watched=(name)=>{
    const object=scene.getObjectByName(name);
    assert.ok(object?.isInstancedMesh);
    let instanceReleased=0, geometryReleased=0, materialReleased=0;
    const onGeometry=()=>geometryReleased++,onMaterial=()=>materialReleased++;
    object.addEventListener('dispose',()=>instanceReleased++);
    object.geometry.addEventListener('dispose',onGeometry);
    object.material.addEventListener('dispose',onMaterial);
    return {object, count:()=>[instanceReleased,geometryReleased,materialReleased], detach(){
      object.geometry.removeEventListener('dispose',onGeometry);
      object.material.removeEventListener('dispose',onMaterial);
    }};
  };
  try{
    for(const quality of ['high','medium','low']){
      move(1213,quality);
      const station=watched(stage);
      move(9480,quality);
      const terminal=watched(dock);
      move(1213,quality);
      const remounted=scene.getObjectByName(stage);
      assert.notEqual(remounted,station.object);
      assert.equal(remounted.geometry,station.object.geometry);
      assert.equal(remounted.material,station.object.material);
      const actual=[station.count(),terminal.count()];station.detach();terminal.detach();
      assert.deepEqual(actual,[[1,0,0],[1,0,0]],'retired chunks release both instance allocations but not shared assets');
    }
  }finally{tour.dispose();}
});

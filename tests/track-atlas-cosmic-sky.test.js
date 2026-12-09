import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, BoxGeometry } from 'three';
import { atlasCloudStructure, createClassicBackdrop } from '../src/classic-backdrop.ts';

test('Cosmic reference planet has one opaque sky pass, no new geometry, and does not override other modes', () => {
  for (const quality of ['medium','high']) assert.equal(atlasCloudStructure('cosmic','track',false,quality),4);
  for (const [preset,endless,quality] of [['sunset',false,'high'],['track',true,'high'],['track',false,'low']]) {
    assert.equal(atlasCloudStructure('cosmic',preset,endless,quality),0);
  }
  for (const [id,expected] of [['frostbite-canyon',3],['canyon',2],['skyfall-archipelago',1],['aurora',0]]) {
    assert.equal(atlasCloudStructure(id,'track',false,'high'),expected);
  }
  const scene=new Scene(), box=new BoxGeometry();
  const {sky,updateSky}=createClassicBackdrop(scene,box,()=>{});
  try {
    const shape=sky.geometry;
    assert.equal(scene.children.length,5);
    assert.equal(sky.material.depthWrite,false);
    assert.equal(sky.material.transparent,false);
    assert.match(sky.material.fragmentShader,/if \(cosmicPlanet\) col = cosmicPlanetSky\(dir,col\);/);
    assert.match(sky.material.fragmentShader,/planetFrontRing/);
    updateSky('cosmic','track',false,'high',0,15);
    assert.equal(sky.material.uniforms.cloudStructure.value,4);
    assert.equal(sky.geometry,shape);
    updateSky('frostbite-canyon','track',false,'high',0,15);
    assert.equal(sky.material.uniforms.cloudStructure.value,3);
  } finally {
    for (const obj of scene.children) {
      if (obj.geometry!==box) obj.geometry.dispose();
      obj.material.dispose();
    }
    box.dispose();
  }
});

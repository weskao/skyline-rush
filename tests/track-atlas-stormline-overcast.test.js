import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Scene } from 'three';
import { atlasCloudStructure, createClassicBackdrop } from '../src/classic-backdrop.ts';

test('Stormline shows its overcast reference sky on finite Medium and High only', () => {
  for (const q of ['medium','high']) assert.equal(atlasCloudStructure('stormline-megacity','track',false,q),5);
  for (const [preset,endless,q] of [['track',false,'low'],['track',true,'high'],['night',false,'high'],['rain',false,'high']]) {
    assert.equal(atlasCloudStructure('stormline-megacity',preset,endless,q),0);
  }
  assert.equal(atlasCloudStructure('cosmic','track',false,'high'),4);
  assert.equal(atlasCloudStructure('neon','track',false,'high'),0);
  const scene = new Scene(), box = new BoxGeometry();
  const {sky,updateSky} = createClassicBackdrop(scene,box,()=>{});
  try {
    updateSky('stormline-megacity','track',false,'high',1,3000);
    assert.equal(sky.material.uniforms.cloudStructure.value,5);
    assert.match(sky.material.fragmentShader,/stormOvercast/);
    assert.match(sky.material.fragmentShader,/stormCloudLedge/);
    assert.equal(scene.children.length,5);
    assert.equal(sky.material.depthWrite,false);
    updateSky('cosmic','track',false,'high',1,3000);
    assert.equal(sky.material.uniforms.cloudStructure.value,4);
  } finally {
    for (const o of scene.children) {if (o.geometry!==box) o.geometry.dispose();o.material.dispose();}
    box.dispose();
  }
});

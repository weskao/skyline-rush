import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import * as backdrop from '../src/classic-backdrop.ts';

test('Skyfall daytime cumulus uses the existing sky draw and respects weather overrides',()=>{
  assert.equal(typeof backdrop.atlasCloudStructure,'function');
  const mode=backdrop.atlasCloudStructure;
  assert.equal(mode('skyfall-archipelago','track',false,'high'),1);
  assert.equal(mode('skyfall-archipelago','track',false,'medium'),1);
  for(const input of [
    ['skyfall-archipelago','night',false,'high'],
    ['skyfall-archipelago','rain',false,'high'],
    ['skyfall-archipelago','track',true,'high'],
    ['skyfall-archipelago','track',false,'low'],
    ...['tokyo','coast','neon','spiral','coastal'].map(id=>[id,'track',false,'high']),
  ]) assert.equal(mode(...input),0);
  for (const id of ['canyon','frostbite-canyon','cosmic']) assert.notEqual(mode(id,'track',false,'high'),1);
  const scene=new THREE.Scene();
  const { sky }=backdrop.createClassicBackdrop(scene,new THREE.BoxGeometry(),()=>{});
  assert.equal(sky.material.depthWrite,false);
  assert.equal(sky.material.uniforms.cloudStructure.value,0);
  assert.equal(scene.children.filter(x=>x.geometry?.type==='SphereGeometry'&&x.material.isShaderMaterial).length,1);
  assert.match(sky.material.fragmentShader,/if\s*\(skyfallCloud\)/);
});

test('the Skyfall cable deck alone gets a cooler upper sky under the default Mid/High look',()=>{
  const scene=new THREE.Scene();
  const backdropFrame=backdrop.createClassicBackdrop(scene,new THREE.BoxGeometry(),()=>{});
  const mix=(id,preset,endless,quality,metres)=>{
    backdropFrame.updateSky(id,preset,endless,quality,0,metres);
    return backdropFrame.sky.material.uniforms.skyfallBridgeBlue?.value;
  };
  for (const tier of ['high','medium']) {
    assert.equal(mix('skyfall-archipelago','track',false,tier,5650),1);
    assert.equal(mix('skyfall-archipelago','track',false,tier,5050),0);
    const approach=mix('skyfall-archipelago','track',false,tier,5380);
    assert.ok(approach>0&&approach<1,'gradually builds approaching the span');
    const exit=mix('skyfall-archipelago','track',false,tier,6800);
    assert.ok(exit>0&&exit<1,'smoothly returns to the original colour');
    assert.equal(mix('skyfall-archipelago','track',false,tier,15560),0);
  }
  for (const args of [
    ['skyfall-archipelago','track',false,'low',5650],
    ['skyfall-archipelago','rain',false,'high',5650],
    ['skyfall-archipelago','track',true,'high',5650],
    ['canyon','track',false,'high',5650],
    ['skyfall-archipelago','track',false,'high',NaN],
  ]) assert.equal(mix(...args),0);
  assert.match(backdropFrame.sky.material.fragmentShader,/skyTop\s*=\s*mix\(skyTop,\s*vec3\([^\n]+\),\s*skyfallBridgeBlue/);
  assert.ok(backdropFrame.sky.material.depthWrite===false);
});

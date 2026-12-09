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

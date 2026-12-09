import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { atlasCloudStructure, createClassicBackdrop } from '../src/classic-backdrop.ts';

test('the finite Canyon uses the reference sky on Medium and High without adding a backdrop',()=>{
  for (const quality of ['medium','high']) assert.equal(atlasCloudStructure('canyon','track',false,quality),2);
  for (const args of [
    ['canyon','track',true,'high'],['canyon','night',false,'high'],
    ['canyon','rain',false,'high'],['canyon','track',false,'low'],
    ['coast','track',false,'high'],['aurora','track',false,'high'],
  ]) assert.equal(atlasCloudStructure(...args),0);
  assert.equal(atlasCloudStructure('skyfall-archipelago','track',false,'high'),1);
  const stage=new THREE.Scene(), box=new THREE.BoxGeometry();
  const backdrop=createClassicBackdrop(stage,box,()=>{});
  try{
    assert.equal(stage.children.length,5);
    assert.equal(backdrop.sky.material.depthWrite,false);
    assert.equal(backdrop.sky.material.uniforms.cloudStructure.value,0);
    assert.match(backdrop.sky.material.fragmentShader,/canyonDaylight/);
    const world=readFileSync(new URL('../src/world.js',import.meta.url),'utf8');
    assert.match(world,/sun\.visible = trackId === 'coast' \|\| \(trackId === 'canyon' && skyStyle !== 2\)/);
  } finally {
    for(const o of stage.children){if(o.geometry!==box)o.geometry.dispose();o.material.dispose();}
    box.dispose();
  }
});

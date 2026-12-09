import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('Coastal headland strata read in the same opaque draw and fade into untouched shoulders',()=>{
  const kit=createSceneryKit();
  const chunks=[];
  try {
    const get=(id,chunk,low=false)=>{
      const group=kit.terrain(id,chunk,low,true,null,true);
      if(group)chunks.push(group);
      assert.equal(group.children.length,1);
      return group.children[0];
    };
    const headland=get('coastal',30),next=get('coastal',31),base=get('coastal',11),low=get('coastal',30,true);
    assert.equal(headland.material,next.material);
    assert.equal(headland.material.transparent,false);
    assert.equal(headland.material.depthWrite,true);
    assert.equal(headland.material.map,null);
    assert.match(headland.material.customProgramCacheKey(),/coastal-cliff-relief/);
    assert.doesNotMatch(base.material.customProgramCacheKey(),/coastal-cliff-relief/);
    assert.doesNotMatch(low.material.customProgramCacheKey(),/coastal-cliff-relief/);
    assert.doesNotMatch(get('alpine',30).material.customProgramCacheKey(),/coastal-cliff-relief/);
    const a=headland.geometry.getAttribute('coastalRelief'),b=next.geometry.getAttribute('coastalRelief');
    assert.equal(a.count,headland.geometry.getAttribute('position').count);
    assert.equal(low.geometry.getAttribute('coastalRelief'),undefined);
    for(let i=0;i<a.count;i+=4)assert.equal(a.getX(i),0);
    assert.ok(a.array.some(x=>x>.8));
    for(let surface=0;surface<2;surface++) {
      const start=(a.count/2)*surface;
      for(let i=0;i<4;i++)assert.equal(a.getX(start+a.count/2-4+i),b.getX(start+i));
    }
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    headland.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/fwidth\(veinField\)/);
    assert.doesNotMatch(shader.fragmentShader,/texture\(|\bdiscard\s*;/);
  } finally { chunks.forEach(group=>group.children.forEach(mesh=>mesh.geometry.dispose()));kit.dispose(); }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {addSkyfallCascades} from '../src/courses/skyfall-cascades.ts';

function cliff(quality){
  const group=new Group();
  const cascade=addSkyfallCascades(group,quality!=='low');
  const bank=group.getObjectByName('Skyfall waterfall rock lips');
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
  bank.material.onBeforeCompile(shader,null);
  return {bank,cascade,shader,group};
}
test('layered rock stays in the existing opaque rock-lip batch and not the moving falls',()=>{
  const high=cliff('high'),low=cliff('low');
  try{
    assert.equal(high.bank.count,5);
    assert.equal(low.bank.count,3);
    assert.deepEqual(high.bank.geometry.attributes.position.array,low.bank.geometry.attributes.position.array);
    assert.deepEqual(high.bank.geometry.index.array,low.bank.geometry.index.array);
    assert.deepEqual(high.bank.instanceMatrix.array.slice(0,3*16),low.bank.instanceMatrix.array);
    assert.equal(high.bank.material.transparent,false);
    assert.match(high.shader.fragmentShader,/atlasSkyfallRockBedding/);
    assert.match(high.shader.fragmentShader,/fwidth/);
    assert.doesNotMatch(low.shader.fragmentShader,/atlasSkyfallRockBedding/);
    assert.equal(high.group.children.filter(o=>o.material===high.cascade).length,5);
    assert.equal(low.group.children.filter(o=>o.material===low.cascade).length,3);
  }finally{
    for(const {group} of [high,low]){
      const materials=new Set();
      group.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material);}});
      for(const mat of materials)mat.dispose();
    }
  }
});

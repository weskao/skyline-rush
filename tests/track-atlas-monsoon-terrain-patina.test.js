import assert from 'node:assert/strict';
import test from 'node:test';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

test('Monsoon wet-ground breakup reuses the original pair of material batches and switches at runtime',()=>{
 const a=createMonsoonRuinsChunk({from:0,to:240,quality:'medium'});
 const b=createMonsoonRuinsChunk({from:240,to:480,quality:'medium'});
 try{
  const banks=a.group.children.filter(o=>o.name==='monsoon-jungle-river-valley-terrain');
  assert.equal(banks.length,2);
  const mat=banks[0].material, remote=b.group.getObjectByName('monsoon-jungle-river-valley-terrain').material;
  assert.equal(banks[1].material,mat);
  assert.equal(mat.customProgramCacheKey(),remote.customProgramCacheKey());
  assert.ok(mat.customProgramCacheKey().includes('monsoon-ground-v1'));
  const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>',uniforms:{}};
  mat.onBeforeCompile(shader,{});
  assert.match(shader.vertexShader,/vMonsoonGround=position/);
  assert.match(shader.fragmentShader,/fwidth\(monsoonCells\)/);
  assert.doesNotMatch(shader.fragmentShader,/\bfloat patch\b/,"patch is reserved in GLSL ES 3");
  const flag=shader.uniforms.monsoonGroundMix;
  assert.equal(flag.value,1);
  const versions=[mat.version,...banks.map(o=>o.geometry.attributes.position.version)];
  a.update(2,false,"low");assert.equal(flag.value,0);
  a.update(4,false,'high');assert.equal(flag.value,1);
  a.update(5,true,'medium');assert.equal(flag.value,1);
  a.update(7,false,'low');assert.equal(flag.value,0);
  assert.deepEqual([mat.version,...banks.map(o=>o.geometry.attributes.position.version)],versions);
 }finally{a.dispose();b.dispose();}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial} from 'three';
import {createTaipeiMarketGlaze} from '../src/taipei-market-glaze.ts';

test('temple-market asphalt warmth uses the existing material and exact road UV origin',()=>{
  const material=new MeshStandardMaterial(), originalKey=material.customProgramCacheKey();
  const update=createTaipeiMarketGlaze(material);
  const compiled=()=>({uniforms:{},vertexShader:'#include <uv_vertex>',fragmentShader:'#include <emissivemap_fragment>'});
  const a=compiled();
  material.onBeforeCompile(a);
  const state=a.uniforms.taipeiMarketGlaze;
  assert.deepEqual(state.value.toArray(),[0,0]);
  const version=material.version,key=material.customProgramCacheKey();
  assert.notEqual(key,originalKey);
  update('taipei','track','high',false,5031);
  assert.deepEqual(state.value.toArray(),[5016,1]);
  update('taipei','track','medium',false,5041);
  assert.deepEqual(state.value.toArray(),[5040,1]);
  const b=compiled(); material.onBeforeCompile(b);
  assert.equal(b.uniforms.taipeiMarketGlaze,state);
  assert.equal(material.customProgramCacheKey(),key);
  assert.equal(material.version,version);
  assert.match(a.vertexShader,/vTaipeiMarketUV = uv/);
  assert.match(a.fragmentShader,/float station = vTaipeiMarketUV.y \* 24.0 \+ taipeiMarketGlaze.x/);
  assert.match(a.fragmentShader,/smoothstep\(\.31,\.50,abs\(offset\)\)/);
  assert.match(a.fragmentShader,/totalEmissiveRadiance \+=/);
  assert.doesNotMatch(a.fragmentShader,/time|sampler|texture/);
  assert.equal(material.map,null);
  assert.equal(material.transparent,false);
});

test('market warmth skips Low, custom weather, Endless, and off-scene sections',()=>{
  const material=new MeshStandardMaterial(), update=createTaipeiMarketGlaze(material);
  const shader={uniforms:{},vertexShader:'',fragmentShader:''};
  material.onBeforeCompile(shader);
  const get=()=>shader.uniforms.taipeiMarketGlaze.value.toArray();
  for(const args of [
    ['canyon','track','high',false,5000],['taipei','sunny','high',false,5000],
    ['taipei','track','low',false,5000],['taipei','track','high',true,5000],
    ['taipei','track','high',false,3000],['taipei','track','high',false,6000],
    ['taipei','track','high',false,NaN],
  ]){
    update('taipei','track','high',false,5000);
    assert.equal(get()[1],1);
    update(...args); assert.deepEqual(get(),[0,0],JSON.stringify(args));
  }
});

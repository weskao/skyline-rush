import test from 'node:test';
import assert from 'node:assert/strict';
import {createCoastalTourWater, usesUnifiedCoastalSea} from '../src/coastal-tour-water.ts';

test('the same water mesh blends only its distant border on finite medium and high',()=>{
  const {mesh,style}=createCoastalTourWater();
  assert.equal(mesh.geometry.parameters.width,4000);
  assert.equal(mesh.geometry.parameters.height,4000);
  assert.equal(mesh.material.depthWrite,false);
  assert.equal(mesh.material.forceSinglePass,true,'a flat transparent sheet presents only one face per pixel');
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
  mesh.material.onBeforeCompile(shader,null);
  const edge=shader.uniforms.coastalWaterEdge;
  assert.equal(edge.value,0);
  assert.match(shader.vertexShader,/coastalWaterWorld\s*=\s*\(modelMatrix/);
  assert.match(shader.fragmentShader,/diffuseColor\.a\s*\*=/);
  assert.match(shader.fragmentShader,/smoothstep\(2100\.0,\s*2950\.0/);
  for(const [low,endless,expected] of [[false,false,1],[true,false,0],[false,true,0]]){
    style(low,endless);
    assert.equal(edge.value,expected);
    assert.equal(mesh.scale.x,expected?2:1);
    assert.equal(mesh.scale.y,expected?2:1);
    assert.equal(usesUnifiedCoastalSea("coastal",low?"low":"high",endless), Boolean(expected));
    assert.equal(mesh.material.opacity,low?.7:.85);
  }
  mesh.geometry.dispose();mesh.material.dispose();
});

test("other tracks never replace their classic background",()=>{
  for(const id of ["coast","alpine","aurora","taipei"])assert.equal(usesUnifiedCoastalSea(id,"high",false),false);
});

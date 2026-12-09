import assert from 'node:assert/strict';
import test from 'node:test';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad } from '../src/courses/stormline-course-graph.ts';

function shaderFor(chunk,edge) {
  const mat=chunk.group.getObjectByName('stormline:road:'+edge).material;
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
    fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
  mat.onBeforeCompile(shader,{});
  return {mat,shader};
}

test('storm entry channels are part of the existing road material, continuous between stream splits and disabled below Medium',()=>{
  const details={value:1};
  const a=createStormlineChunk('s-boulevard',120,300,sampleStormlineRoad,'medium',undefined,details);
  const b=createStormlineChunk('s-boulevard',300,600,sampleStormlineRoad,'high',undefined,details);
  const low=createStormlineChunk('s-boulevard',120,300,sampleStormlineRoad,'low');
  const later=createStormlineChunk('hairpin-west',120,300,sampleStormlineRoad,'high');
  try{
    const p=shaderFor(a,'s-boulevard'),q=shaderFor(b,'s-boulevard');
    assert.match(p.shader.fragmentShader,/atlasStreetDrain/);
    assert.equal(p.shader.uniforms.atlasStreetDrainEnabled,details);
    assert.equal(q.shader.uniforms.atlasStreetDrainEnabled,details);
    assert.equal(p.mat.customProgramCacheKey(),q.mat.customProgramCacheKey());
    assert.notEqual(p.mat.customProgramCacheKey(),shaderFor(later,'hairpin-west').mat.customProgramCacheKey());
    assert.doesNotMatch(shaderFor(low,'s-boulevard').shader.fragmentShader,/atlasStreetDrain/);
    assert.doesNotMatch(shaderFor(later,'hairpin-west').shader.fragmentShader,/atlasStreetDrain/);
    const structureNames=chunk=>chunk.group.children.map(x=>x.name).filter(name=>!name.startsWith('stormline:billboard:'));
    assert.deepEqual(structureNames(a),structureNames(low));
    for(const chunk of [a,b]){
      const meshes=chunk.group.children.filter(x=>x.name==='stormline:road:s-boulevard');
      assert.equal(meshes.length,1);
      assert.equal(meshes[0].material.transparent,false);
      assert.equal(meshes[0].material.map,null);
    }
    const roadA=a.group.getObjectByName('stormline:road:s-boulevard').geometry;
    const roadB=b.group.getObjectByName('stormline:road:s-boulevard').geometry;
    const dry=low.group.getObjectByName('stormline:road:s-boulevard').geometry;
    assert.equal(roadA.attributes.uv.getY(roadA.attributes.uv.count-1),roadB.attributes.uv.getY(1));
    assert.deepEqual(roadA.attributes.position.array,dry.attributes.position.array);
    assert.deepEqual(roadA.index.array,dry.index.array);
  } finally { for(const chunk of [a,b,low,later])chunk.dispose(); }
});

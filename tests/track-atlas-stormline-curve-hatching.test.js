import assert from 'node:assert/strict';
import test from 'node:test';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad } from '../src/courses/stormline-course-graph.ts';

function inspect(edge,from,to,quality,detail) {
  const chunk=createStormlineChunk(edge,from,to,sampleStormlineRoad,quality,undefined,detail);
  const road=chunk.group.getObjectByName('stormline:road:'+edge);
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
    fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
  road.material.onBeforeCompile(shader,{});
  return {chunk,road,shader};
}

test('wet hairpin hatching reuses opaque asphalt and keeps metric phase across independent chunks',()=>{
  const detail={value:1};
  const rows=[
    inspect('hairpin-west',420,550,'medium',detail),
    inspect('hairpin-west',550,760,'high',detail),
    inspect('hairpin-west',420,550,'low'),
    inspect('north-arterial',0,300,'high',detail),
    inspect('flood-street',420,550,'high',detail)
  ];
  const [a,b,low,north,off]=rows;
  try{
    const station=row=>row.road.geometry.getAttribute('atlasStormCurveStation');
    assert.equal(station(a).getX(0),420);
    assert.equal(station(a).getX(station(a).count-1),550);
    assert.equal(station(b).getX(0),550);
    assert.equal(station(b).getX(1),550);
    assert.equal(station(north).getX(0),0);
    assert.equal(station(off),undefined);
    assert.equal(station(low),undefined);
    for(const row of [a,b,north]){
      assert.equal(station(row).count,row.road.geometry.attributes.position.count);
      assert.equal(row.road.material.transparent,false);
      assert.equal(row.road.material.map,null);
      assert.equal(row.shader.uniforms.atlasStormCurveEnabled,detail);
      assert.match(row.shader.fragmentShader,/atlasStormCurveStripe/);
      assert.match(row.shader.fragmentShader,/fwidth\(atlasStormCurvePhase\)/);
      assert.equal(row.chunk.group.children.filter(node=>node.name===row.road.name).length,1);
    }
    assert.deepEqual(a.road.geometry.attributes.position.array,low.road.geometry.attributes.position.array);
    assert.deepEqual(a.road.geometry.index.array,low.road.geometry.index.array);
    assert.doesNotMatch(off.shader.fragmentShader,/atlasStormCurveStripe/);
    assert.notEqual(off.road.material.customProgramCacheKey(),a.road.material.customProgramCacheKey());
    assert.deepEqual(a.shader.uniforms.atlasStormCurveSpan.value,[50,2150]);
    assert.deepEqual(north.shader.uniforms.atlasStormCurveSpan.value,[24,935]);
  } finally {for(const row of rows)row.chunk.dispose();}
});

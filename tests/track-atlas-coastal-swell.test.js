import assert from 'node:assert/strict';
import test from 'node:test';
import { createCoastalTourWater } from '../src/coastal-tour-water.ts';

test('open coastal swells stay pinned to world coordinates and freeze for reduced motion',()=>{
  const {mesh,style,animate}=createCoastalTourWater();
  try {
    assert.equal(typeof animate,'function');
    const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
    mesh.material.onBeforeCompile(s);
    assert.match(s.fragmentShader,/coastalWaterWorld\.xz\s*\+\s*coastalSwellOrigin/);
    assert.match(s.fragmentShader,/fwidth\(coastalCrestPhase\)/);
    assert.match(s.fragmentShader,/coastalCrestPhase=[^;]+sin\(crossPhase\)/,
      'bend a continuous primary crest instead of dotting intersections of two waves');
    assert.match(s.fragmentShader,/float wave=sin\(coastalCrestPhase\);/);
    assert.match(s.fragmentShader,/coastalWaterEdge\s*>\s*\.5/);
    style(false,false);
    animate(700,-4120,11,false);
    assert.deepEqual(s.uniforms.coastalSwellOrigin.value.toArray(),[700,-4120]);
    assert.equal(s.uniforms.coastalSwellTime.value,11);
    animate(715,-4190,19,true);
    assert.deepEqual(s.uniforms.coastalSwellOrigin.value.toArray(),[715,-4190]);
    assert.equal(s.uniforms.coastalSwellTime.value,0);
    for(const [low,endless] of [[true,false],[false,true]]){
      style(low,endless);
      animate(715,-4190,19,false);
      assert.equal(s.uniforms.coastalWaterEdge.value,0);
      assert.equal(s.uniforms.coastalSwellTime.value,0);
    }
    assert.equal(mesh.material.map,null);
    assert.equal(mesh.material.depthWrite,false);
  }finally{mesh.geometry.dispose();mesh.material.dispose();}
});

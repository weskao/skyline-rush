import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { ROAD_UV_METRES } from '../src/geometry.ts';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';

test('Coastal damp film follows the streamed seawall distance and preserves other qualities',()=>{
  const material=new MeshStandardMaterial();
  const state=()=>({uniforms:{},vertexShader:'#include <uv_vertex>',fragmentShader:[
    '#include <color_fragment>','#include <emissivemap_fragment>','#include <roughnessmap_fragment>',
  ].join('\n')});
  try{
    const origin=4817;
    assert.equal(setAtlasRoadSurface(material,'coastal','high',-1,NaN,origin),true);
    const shader=state();material.onBeforeCompile(shader,undefined);
    const wet=shader.uniforms.atlasCoastalWetOrigin;
    assert.ok(wet);
    assert.equal(wet.value.x,Math.floor(origin/ROAD_UV_METRES)*ROAD_UV_METRES);
    assert.equal(wet.value.y,1);
    assert.match(shader.fragmentShader,/coastalWetStation = vAtlasRoadUV\.y/);
    assert.match(shader.fragmentShader,/smoothstep\(4710\.,4855\.,coastalWetStation\)/);
    assert.match(shader.fragmentShader,/1\.-smoothstep\(6430\.,6570\.,coastalWetStation\)/);
    assert.match(shader.fragmentShader,/mix\(roughnessFactor,\.68,coastalDampFilm/);
    setAtlasRoadSurface(material,'coastal','medium',-1,NaN,5010);
    assert.equal(wet.value.x,Math.floor(5010/ROAD_UV_METRES)*ROAD_UV_METRES);
    setAtlasRoadSurface(material,'cosmic','high',-1,NaN,5010);
    assert.equal(wet.value.y,0);
    setAtlasRoadSurface(material,'coastal','low',-1,NaN,5010);
    const low=state();material.onBeforeCompile(low,undefined);
    assert.equal(low.uniforms.atlasCoastalWetOrigin,undefined);
  }finally{material.dispose();}
});

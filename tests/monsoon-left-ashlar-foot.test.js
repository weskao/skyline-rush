import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial} from 'three';
import {monsoonTerrainMesh} from '../src/courses/monsoon-terrain-mesh.ts';
import {setupMonsoonGroundPatina} from '../src/courses/monsoon-terrain-patina.ts';

test('the two near left courtyard stone courses keep their geometry and read darker at their real feet',()=>{
  const material=new MeshStandardMaterial({vertexColors:true});
  const terrain=monsoonTerrainMesh(5100,5400,-1,material,{mud:'#60705d',jungle:'#334931'},true);
  try{
    const {geometry}=terrain, marks=geometry.attributes.monsoonCourtyardWeathering;
    const ranges=geometry.userData.courtyardAshlar;
    assert.equal(ranges.length,4);
    for(const range of ranges) {
      const body=marks.array.slice(range.firstVertex,range.firstVertex+range.vertices);
      if(range.station!==5184&&range.station!==5229){assert.ok(body.every(x=>x===255));continue;}
      assert.equal(body.length,220);
      assert.equal(body.filter(x=>x===236).length,88,'mark only each stone face’s two true lower vertices');
      assert.ok(body.every((v,i)=>v===(i%20<16&&i%4<2?236:245)));
    }
    assert.equal(terrain.material,material);
    const enable=setupMonsoonGroundPatina(material,false,true);
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
    material.onBeforeCompile(shader,{});
    assert.match(shader.fragmentShader,/courtyardAshlarFoot/);
    assert.match(shader.fragmentShader,/vMonsoonGroundUp/);
    assert.doesNotMatch(shader.fragmentShader,/sampler/);
    enable(false);assert.equal(shader.uniforms.monsoonGroundMix.value,0);
    enable(true);assert.equal(shader.uniforms.monsoonGroundMix.value,1);
  }finally{terrain.geometry.dispose();material.dispose();}
});

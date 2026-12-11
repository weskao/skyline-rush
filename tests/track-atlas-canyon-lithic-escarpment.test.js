import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, Scene, ShaderLib } from 'three';
import { createCanyonEscarpment } from '../src/canyon-escarpment.ts';
import { applyCanyonRockPatina } from '../src/canyon-rock-patina.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

const shader=()=>({uniforms:{},vertexShader:ShaderLib.standard.vertexShader,
 fragmentShader:ShaderLib.standard.fragmentShader});

test('finite Canyon escarpment mottles and fractures its stone without changing the shared ravine or Dune shader',()=>{
  const scene=new Scene(), roadside=createCanyonEscarpment(scene), generic=new MeshStandardMaterial();
  try{
    roadside.update(classicRoadRoute('canyon'),675,'high');
    const mesh=scene.getObjectByName('Canyon layered sandstone escarpment');
    assert.ok(mesh?.isInstancedMesh);
    const cliff=shader(), legacy=shader();
    mesh.material.onBeforeCompile(cliff);
    applyCanyonRockPatina(generic,{value:1});
    generic.onBeforeCompile(legacy);
    assert.notEqual(mesh.material.customProgramCacheKey(),generic.customProgramCacheKey());
    assert.match(cliff.fragmentShader,/canyonSlantedFracture/);
    assert.match(cliff.fragmentShader,/canyonLithicMottle/);
    assert.doesNotMatch(legacy.fragmentShader,/canyonSlantedFracture|canyonLithicMottle/);
    assert.match(cliff.fragmentShader,/canyonPatinaStrength\s*>\s*0\./);
    assert.doesNotMatch(cliff.fragmentShader,/sampler2D atlasSandstone|\bdiscard\b/);
    assert.ok(mesh.material.depthWrite && !mesh.material.transparent && !mesh.material.map);
    roadside.update(classicRoadRoute('canyon'),675,'low');
    assert.equal(cliff.uniforms.atlasSandstoneDetail.value,0);
  }finally{roadside.dispose();generic.dispose();}
});

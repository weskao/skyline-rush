import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { setMonsoonRoadFilm } from '../src/courses/monsoon-wet-road.ts';

test('a grazing wet-road highlight follows broken asphalt grain while Low restores the stock program',()=>{
 const material=new MeshStandardMaterial();
 const shader=()=>({vertexShader:'#include <uv_vertex>',fragmentShader:
 '#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <emissivemap_fragment>'});
 const stock=material.customProgramCacheKey();
 setMonsoonRoadFilm(material,true);
 const wet=shader();material.onBeforeCompile(wet);
 assert.match(wet.fragmentShader,/float monsoonAsphaltGrain/);
 assert.match(wet.fragmentShader,/float monsoonGrainFootprint[^;]*fwidth\(vMonsoonRoadUV\.y\)/);
 assert.match(wet.fragmentShader,/roughnessFactor = mix\(roughnessFactor,\.39 \+ \.18 \* monsoonAsphaltGrain,monsoonWetFilm\*\.35 \+ monsoonRunnels\*\.20\)/);
 assert.doesNotMatch(wet.fragmentShader,/sampler2D|\bdiscard\b/);
 setMonsoonRoadFilm(material,false);
 const dry=shader();material.onBeforeCompile(dry);
 assert.doesNotMatch(dry.fragmentShader,/monsoonAsphaltGrain/);
 assert.equal(material.customProgramCacheKey(),stock);
 material.dispose();
});

test('wet Monsoon runnels concentrate the existing grazing sheen without brightening the entire lane',()=>{
 const material=new MeshStandardMaterial();
 try{
  setMonsoonRoadFilm(material,true);
  const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
  material.onBeforeCompile(shader);
  const mix=shader.fragmentShader.match(/totalEmissiveRadiance \+= vec3\(([^)]+)\) \* monsoonWetFilm \* \(([.\d]+) \+ ([.\d]+) \* monsoonRunnels\)/);
  assert.ok(mix);
  const tint=mix[1].split(',').map(Number),base=Number(mix[2]),runnel=Number(mix[3]);
  assert.ok(base<=.34&&runnel>=.66&&Math.abs(base+runnel-1)<1e-6);
  assert.ok(Math.max(...tint)<=.085,'preserve the wide-highlight safety ceiling');
  assert.doesNotMatch(shader.fragmentShader,/\btexture(?:2D)?\s*\(|\bdiscard\s*;/);
  setMonsoonRoadFilm(material,false);
  assert.doesNotMatch(material.onBeforeCompile.toString(),/monsoonRunnels/);
 }finally{material.dispose();}
});

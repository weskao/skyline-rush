import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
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

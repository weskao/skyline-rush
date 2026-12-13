import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { applyCanyonRockPatina } from '../src/canyon-rock-patina.ts';

const sample=()=>({vertexShader:'#include <common>\n#include <begin_vertex>',
 fragmentShader:'#include <common>\n#include <color_fragment>',uniforms:{}});

test('roadside sandstone breaks the repeating baked bands without changing masked bridge stone or Low',()=>{
 const roadside=new MeshStandardMaterial(), ravine=new MeshStandardMaterial(), strength={value:0};
 applyCanyonRockPatina(roadside,strength);
 applyCanyonRockPatina(ravine,strength,true);
 const cliff=sample(),bridge=sample();
 roadside.onBeforeCompile(cliff);ravine.onBeforeCompile(bridge);
 assert.match(cliff.fragmentShader,/float canyonLithicFace\s*=/);
 assert.match(cliff.fragmentShader,/diffuseColor.rgb = mix\(diffuseColor.rgb, canyonNaturalStone, canyonPatinaStrength\s*\*\s*\.61\)/);
 assert.doesNotMatch(bridge.fragmentShader,/canyonLithicFace|canyonNaturalStone/);
 assert.match(cliff.fragmentShader,/float canyonMineralBands = \([^;]+\) \* \.54;/);
 assert.doesNotMatch(bridge.fragmentShader,/float canyonMineralBands[^;]*\* \.54/);
 assert.match(cliff.fragmentShader,/if \(canyonPatinaStrength > 0\.\)/);
 assert.doesNotMatch(cliff.fragmentShader,/sampler2D|\bdiscard\b/);
 assert.equal(cliff.uniforms.atlasSandstoneDetail,strength);
 roadside.dispose();ravine.dispose();
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('the sheltered inland bank gets dune vegetation and the seaward path and Low keep their surfaces',()=>{
 const kit=createSceneryKit();
 const bay=kit.terrain('coastal',73,false,true,null,true,true);
 const low=kit.terrain('coastal',73,true,true,null,true,true);
 const endless=kit.terrain('coastal',73,false,true,null,true,false);
 try{
  const [bank]=bay.children, shaders={...ShaderLib.standard,uniforms:{}};
  bank.material.onBeforeCompile(shaders);
  assert.match(shaders.fragmentShader,/float coastalInlandDune = -vCoastalPath.y/);
  assert.match(shaders.fragmentShader,/float coastalScrubMosaic\s*=/);
  assert.match(shaders.fragmentShader,/coastalDuneCell = floor\(coastalDunePatch\)/);
  assert.match(shaders.fragmentShader,/fwidth\(coastalDunePatch\)/);
  assert.match(shaders.fragmentShader,/\.68\*scrubEdge\*scrubPixel\*coastalPatchCoverage/,'leave bare ground between populated clumps');
  assert.doesNotMatch(shaders.fragmentShader,/float scrubDrift = sin/,'use scrub patches rather than parallel stripes');
  assert.match(shaders.fragmentShader,/smoothstep\(18\.0,24\.0,coastalInlandDune\)/);
  assert.match(shaders.fragmentShader,/diffuseColor.rgb=mix\(diffuseColor.rgb,vec3\(\.226,\.188,\.123\)\*tread,\.71\*sand\)/);
  assert.ok(!bank.material.transparent&&!bank.material.map);
  for(const g of [low,endless])assert.equal(g.children[0].geometry.getAttribute('coastalPathSite'),undefined);
 }finally{
  for(const g of [bay,low,endless])for(const mesh of g.children)mesh.geometry.dispose();
  kit.dispose();
 }
});

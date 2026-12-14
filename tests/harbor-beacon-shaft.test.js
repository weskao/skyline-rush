import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial,ShaderLib} from 'three';
import {applyHarborBeaconLantern} from '../src/harbor-beacon-lantern.ts';
test('the shaft gets two matte service openings below, without touching the lit lantern room',()=>{
 const m=new MeshStandardMaterial();
 try{
  const quality=applyHarborBeaconLantern(m);
  const s={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  m.onBeforeCompile(s,null);
  assert.match(s.fragmentShader,/if\s*\(y<8\.\)/);
  assert.match(s.fragmentShader,/float harborShaftRecess[\s\S]+atlasHarborLantern\*harborShaftRecess/);
  assert.match(s.fragmentShader,/totalEmissiveRadiance\+=vec3\(\.15,\.056,\.012\)\*harborGlass/);
  assert.deepEqual(Object.keys(s.uniforms),['atlasHarborLantern']);
  quality('high');assert.equal(s.uniforms.atlasHarborLantern.value,1);
  quality('medium');assert.equal(s.uniforms.atlasHarborLantern.value,.72);
  quality('low');assert.equal(s.uniforms.atlasHarborLantern.value,0);
  assert.equal(m.map,null);
 }finally{m.dispose();}
});

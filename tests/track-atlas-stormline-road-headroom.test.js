import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { addWetReflections } from '../src/courses/stormline-road-material.ts';

test('wet asphalt compresses indirect specular peaks without muting rain cues or diffuse light',()=>{
  const mat=new MeshStandardMaterial();
  try{
    const headroom={value:1};
    addWetReflections(mat,{value:0},undefined,undefined,headroom);
    const s={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    mat.onBeforeCompile(s);
    assert.equal(s.uniforms.atlasStormIblEnabled,headroom);
    headroom.value=0;
    assert.equal(s.uniforms.atlasStormIblEnabled.value,0);
    const stamp=s.fragmentShader.indexOf('float stormIblPeak');
    assert.ok(stamp>s.fragmentShader.indexOf('#include <lights_fragment_end>'));
    assert.match(s.fragmentShader,/float peakOverKnee = max\(0\.0, stormIblPeak - knee\)/);
    assert.match(s.fragmentShader,/reflectedLight\.indirectSpecular\s*\*=\s*mix\(1\.0, softPeak/);
    assert.doesNotMatch(s.fragmentShader,/reflectedLight\.(directSpecular|indirectDiffuse|directDiffuse)\s*[*/]=/);
    assert.match(s.fragmentShader,/totalEmissiveRadiance [+=]+ .*atlasStreak/);
    assert.match(s.fragmentShader,/atlasStormFlash \* atlasGrazing/);
    assert.equal(mat.transparent,false);
    assert.equal(mat.map,null);
  }finally{mat.dispose();}
});

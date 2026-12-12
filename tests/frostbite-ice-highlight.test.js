import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { addFrostbiteRoadIce } from '../src/courses/frostbite-road-ice.ts';

test('ice compresses only bright indirect highlights with a finite soft ceiling',()=>{
  const mat=new MeshStandardMaterial();
  try{
    const strength=addFrostbiteRoadIce(mat);
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',
      fragmentShader:['color','roughnessmap','emissivemap','lights'].map(k=>'#include <'+k+(k==='lights'?'_fragment_end':'_fragment')+'>').join('\n')};
    mat.onBeforeCompile(shader,undefined);
    const glsl=shader.fragmentShader;
    assert.match(glsl,/softPeak = min\(iceIblPeak,/);
    assert.match(glsl,/shoulder \* excess \/ \(shoulder \+ excess\)/);
    assert.match(glsl,/indirectSpecular \*= mix\(1\.0, softPeak \/ max\(iceIblPeak,/);
    assert.doesNotMatch(glsl,/reflectedLight\.(?:indirectDiffuse|directSpecular)\s*\*=/);
    assert.equal(shader.uniforms.atlasIceStrength,strength);
    strength.value=0;
    assert.equal(shader.uniforms.atlasIceStrength.value,0);
    assert.match(glsl,/if \(atlasIceStrength > 0\.0\) \{/);
  }finally{mat.dispose();}
});

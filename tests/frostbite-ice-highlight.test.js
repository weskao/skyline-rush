import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { addFrostbiteRoadIce } from '../src/courses/frostbite-road-ice.ts';

test('ice keeps its indirect soft ceiling and leaves diffuse illumination untouched',()=>{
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
    assert.doesNotMatch(glsl,/reflectedLight\.(?:indirectDiffuse|directDiffuse)\s*\*=/);
    assert.equal(shader.uniforms.atlasIceStrength,strength);
    strength.value=0;
    assert.equal(shader.uniforms.atlasIceStrength.value,0);
    assert.match(glsl,/if \(atlasIceStrength > 0\.0\) \{/);
  }finally{mat.dispose();}
});

test('only excess direct specular energy in the opening ice corridor gets a soft ceiling',()=>{
  const mat=new MeshStandardMaterial();
  try {
    addFrostbiteRoadIce(mat);
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <lights_fragment_end>'};
    mat.onBeforeCompile(shader,undefined);
    const glsl=shader.fragmentShader;
    assert.match(glsl,/entranceMetres\s*=\s*-atlasIcePosition\.y/,
      'the ramp follows this route in absolute coordinates, not the camera');
    assert.match(glsl,/entranceSpecular\s*=\s*smoothstep\(690\.0,\s*810\.0,\s*entranceMetres\)\s*\*\s*\(1\.0\s*-\s*smoothstep\(1190\.0,\s*1430\.0,\s*entranceMetres\)\)/);
    assert.match(glsl,/entranceSoftPeak\s*=\s*min\(directPeak,/,'retain ordinary reflections');
    assert.match(glsl,/reflectedLight\.directSpecular\s*\*=\s*mix\(1\.0,.*entranceSpecular\s*\*\s*atlasIceStrength\)/);
  } finally { mat.dispose(); }
});

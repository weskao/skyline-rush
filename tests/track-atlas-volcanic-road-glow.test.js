import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib } from 'three';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';

test('the original opaque Volcanic pavement catches restrained right-bank light without altering its paint on Low',()=>{
  const low=createVolcanicCrownChunk('ground-4',0,'low'), mid=createVolcanicCrownChunk('ground-4',0,'medium');
  try {
    const road=chunk=>chunk.group.getObjectByName('physical-road');
    const shader=()=>({vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}});
    const a=shader(),b=shader();
    road(low).material.onBeforeCompile(a,null);
    road(mid).material.onBeforeCompile(b,null);
    assert.equal(a.fragmentShader,b.fragmentShader);
    assert.equal(a.uniforms.volcanicRoadGleam.value,0);
    const signal=b.uniforms.volcanicRoadGleam;
    assert.equal(signal.value,1);
    assert.match(b.fragmentShader,/volcanicRoadUv\.x-.64/);
    assert.match(b.fragmentShader,/totalEmissiveRadiance \+= /);
    assert.match(b.fragmentShader,/dot\(normal, normalize\(vViewPosition\)\)/);
    assert.equal(road(mid).material.transparent,false);
    const version=road(mid).material.version;
    mid.update(2,true,true);assert.equal(signal.value,1,'static bounce survives reduced motion');
    mid.update(3,false,false);assert.equal(signal.value,0);
    assert.equal(road(mid).material.version,version);
  }finally{low.dispose();mid.dispose();}
});

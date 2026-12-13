import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ShaderLib } from 'three';
import { createStormlineFloodway } from '../src/courses/stormline-floodway.ts';

test('controlled flood water adds advected foam ribbons on the existing water strip, not the dry coping',()=>{
  const flood=createStormlineFloodway();
  try {
    const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
    flood.mesh.material.onBeforeCompile(shader,undefined);
    const text=shader.fragmentShader;
    assert.match(text,/float stormlineFoamRibbons\s*=/);
    assert.match(text,/float along=stream.x-atlasFloodClock\*4.2/);
    assert.match(text,/stormlineFoamRibbons[^;]*floodCrossFootprint/);
    assert.match(text,/vec3\([^)]*\)\s*\*stormlineFoamRibbons[^;]*atlasFloodMotion/);
    flood.update(450,10,true,'high');
    assert.equal(shader.uniforms.atlasFloodClock.value,0);
    assert.equal(shader.uniforms.atlasFloodMotion.value,1);
    flood.update(450,10,false,'high');
    assert.equal(shader.uniforms.atlasFloodClock.value,10);
    flood.update(450,10,false,'low');
    assert.equal(shader.uniforms.atlasFloodMotion.value,0);
    assert.equal(flood.mesh.material.map,null);
  }finally{flood.dispose();}
});

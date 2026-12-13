import test from 'node:test';
import assert from 'node:assert/strict';
import {createStormlineFloodway} from '../src/courses/stormline-floodway.ts';

test('turbulent foam stays in the existing flow strip with the same quality and freeze controls',()=>{
  const flood=createStormlineFloodway();
  try{
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    flood.mesh.material.onBeforeCompile(shader,null);
    const src=shader.fragmentShader;
    assert.match(src,/vStormlineFloodFlow\.x\s*>\s*\.5/);
    assert.match(src,/stream\.x\s*-\s*atlasFloodClock/);
    assert.match(src,/float nearWallFoam/);
    assert.match(src,/fwidth\(stream\.x\)/);
    const {atlasFloodClock,atlasFloodMotion}=shader.uniforms;
    flood.update(300,1.5,false,'high');
    assert.deepEqual([atlasFloodClock.value,atlasFloodMotion.value],[1.5,1]);
    flood.update(300,1.5,true,'high');
    assert.deepEqual([atlasFloodClock.value,atlasFloodMotion.value],[0,1]);
    flood.update(300,1.5,false,'low');
    assert.equal(atlasFloodMotion.value,0);
    assert.equal(flood.mesh.material.transparent,false);
  }finally{flood.dispose();}
});

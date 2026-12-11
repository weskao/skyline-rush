import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';

test('Aurora keeps the touchscreen shelf cap without downgrading selected slate detail',()=>{
  const scene=new Scene(), aurora=createAuroraEscarpment(scene);
  const route={point:(s,x=0)=>[x,-s],elevation:()=>0,heading:()=>0};
  try {
    aurora.update(route,1120,'low','low');
    const mesh=scene.getObjectByName('Aurora snow-layered escarpment');
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'};
    mesh.material.onBeforeCompile(shader);
    const strength=shader.uniforms.auroraSlateWeathering, geometry=mesh.geometry;
    const version=mesh.instanceMatrix.version;
    assert.equal(strength.value,0);
    assert.equal(mesh.count,10);
    for(const quality of ['medium','high']){
      aurora.update(route,1120,'low',quality);
      assert.equal(strength.value,1,'selected slate detail should be active despite the touch geometry cap');
      assert.equal(mesh.count,10);
      assert.equal(mesh.instanceMatrix.version,version);
      assert.equal(mesh.geometry,geometry);
    }
    aurora.update(route,1120,'low');
    assert.equal(strength.value,0);
  } finally {aurora.dispose();}
});

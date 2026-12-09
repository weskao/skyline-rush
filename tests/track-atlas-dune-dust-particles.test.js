import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Points,ShaderLib} from 'three';
import {createDuneTempestVisualChunk} from '../src/courses/dune-tempest-chunk.ts';

const sample=(id,s)=>({point:[0,8,-s],forward:[0,0,-1],right:[1,0,0],up:[0,1,0],width:32});

test('Dune wind already uses one depth-tested point batch; soften edges and fade sprites near the chase camera',()=>{
  const visual=createDuneTempestVisualChunk(new Group(),'dune-s-bends',440,580,()=>1000,sample,'high');
  try {
    const dust=visual.group.getObjectByName('Dune sandstorm dune-gusts');
    assert.ok(dust instanceof Points);
    assert.equal(visual.group.children.filter(o=>o instanceof Points).length,1);
    const material=dust.material;
    const shader={vertexShader:ShaderLib.points.vertexShader,fragmentShader:ShaderLib.points.fragmentShader,uniforms:{}};
    material.onBeforeCompile(shader);
    assert.match(material.customProgramCacheKey(),/dune-.*dust/);
    assert.match(shader.vertexShader,/duneDustDepth\s*=\s*-mvPosition\.z/);
    assert.match(shader.fragmentShader,/gl_PointCoord/);
    assert.match(shader.fragmentShader,/smoothstep\(6\.0,\s*23\.0,\s*duneDustDepth\)/);
    assert.match(shader.fragmentShader,/diffuseColor\.a \*= disk \* nearbyClearance/);
    assert.equal(material.depthTest,true);
    assert.equal(material.depthWrite,false);
    assert.equal(material.map,null);
    const buffer=dust.geometry.attributes.position;
    assert.equal(buffer.count,160);
    visual.update(5,'high',false);
    const gpuVersion=buffer.version;
    visual.update(5,'high',false);
    assert.equal(buffer.version,gpuVersion,'no second upload for the same race time');
    visual.update(6,'high',true);
    assert.equal(dust.geometry.drawRange.count,0,'reduced motion remains frame-stable and clear');
    assert.equal(buffer.version,gpuVersion);
  }finally{visual.dispose();}
});

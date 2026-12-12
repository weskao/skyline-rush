import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { useAuthoredStaticProp } from '../src/world-tour-detail-plan.js';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { buildShaderRack } from '../src/world-tour-shader-rack.ts';

test('finite Medium/High Cosmic habitats select the panelled hull without changing other props',()=>{
  const solid=()=>[], habitat={kind:'habitat'};
  assert.equal(useAuthoredStaticProp('cosmic',habitat,'high',true,solid),true);
  assert.equal(useAuthoredStaticProp('cosmic',habitat,'medium',true,solid),true);
  assert.equal(useAuthoredStaticProp('cosmic',habitat,'low',true,solid),false);
  assert.equal(useAuthoredStaticProp('cosmic',habitat,'high',false,solid),false);
  assert.equal(useAuthoredStaticProp('coastal',habitat,'high',true,solid),false);
  assert.equal(useAuthoredStaticProp('cosmic',{kind:'satellite'},'high',true,solid),false);
});

test('habitat metal and windows reuse the existing opaque geometry and warm before launch',()=>{
  const kit=createSceneryKit();
  try{
    const old=kit.build('cosmic','habitat',1), a=kit.build('cosmic','habitat',1,true), b=kit.build('cosmic','habitat',1,true);
    assert.equal(a.children.length,old.children.length);
    const newMaterial=a.children[0].material;
    assert.equal(newMaterial.customProgramCacheKey(),'cosmic-armored-habitat-v1');
    assert.notEqual(newMaterial,old.children[0].material);
    assert.equal(newMaterial,b.children[0].material);
    const pane=a.children[2].material;
    assert.notEqual(pane,old.children[2].material);
    assert.equal(pane,b.children[2].material);
    assert.ok(pane.emissive.r>pane.emissive.b);
    for(const [i,mesh] of a.children.entries()){
      const prior=old.children[i];
      assert.equal(mesh.geometry,prior.geometry);
      assert.deepEqual(mesh.position.toArray(),prior.position.toArray());
      assert.deepEqual(mesh.scale.toArray(),prior.scale.toArray());
      assert.ok(!mesh.material.transparent&&mesh.material.depthWrite);
      assert.equal(mesh.material.map,null);
    }
    const tunnel={buildChunk:()=>new Group(),plainSamples:()=>[]},rack=buildShaderRack('cosmic',kit,tunnel);
    const warmed=[];
    rack.traverse(o=>{if(o.material===newMaterial)warmed.push(o);});
    assert.ok(warmed.some(o=>o.isInstancedMesh)&&warmed.some(o=>!o.isInstancedMesh));
  }finally{kit.dispose();}
});

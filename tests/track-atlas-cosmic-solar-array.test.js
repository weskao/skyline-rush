import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { useAuthoredStaticProp } from '../src/world-tour-detail-plan.js';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { buildShaderRack } from '../src/world-tour-shader-rack.ts';

test('the solar arrays get finite Mid/High panels without restyling service sockets or stock tiers',()=>{
  const p={kind:'solar-panel'},solid=()=>[];
  assert.ok(useAuthoredStaticProp('cosmic',p,'high',true,solid),'High finite must select solar cells, not the stock signlike box');
  assert.ok(useAuthoredStaticProp('cosmic',p,'medium',true,solid));
  assert.equal(useAuthoredStaticProp('cosmic',p,'low',true,solid),false);
  assert.equal(useAuthoredStaticProp('cosmic',p,'high',false,solid),false);
  assert.equal(useAuthoredStaticProp('coastal',p,'high',true,solid),false);
  const kit=createSceneryKit();
  try{
    const old=kit.build('cosmic','solar-panel'),styled=kit.build('cosmic','solar-panel',1,true);
    const repeated=kit.build('cosmic','solar-panel',1,true);
    assert.equal(styled.children.length,old.children.length);
    const wings=styled.children[1].material;
    assert.notEqual(wings,old.children[1].material);
    assert.equal(wings,styled.children[2].material);
    assert.equal(wings,repeated.children[1].material);
    const join=styled.children[3].material;
    assert.notEqual(join,old.children[3].material);
    assert.equal(join,repeated.children[3].material);
    assert.ok(join.color.getHex() < old.children[3].material.color.getHex());
    assert.equal(styled.children[0].material,old.children[0].material);
    const socket=kit.build('cosmic','service-socket',1,true);
    assert.ok(socket.children.every(child=>child.material!==join&&child.material!==wings));
    for(const [i,mesh] of styled.children.entries()){
      const prior=old.children[i];
      assert.equal(mesh.geometry,prior.geometry);
      assert.deepEqual(mesh.position.toArray(),prior.position.toArray());
      assert.deepEqual(mesh.scale.toArray(),prior.scale.toArray());
      assert.equal(mesh.material.map,null);
      assert.ok(!mesh.material.transparent&&mesh.material.depthWrite);
    }
    const shader={uniforms:{},vertexShader:'#include <uv_vertex>',fragmentShader:'#include <color_fragment>'};
    wings.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/solarCellGrid/);
    assert.match(shader.fragmentShader,/fwidth/);
    const rack=buildShaderRack('cosmic',kit,{buildChunk:()=>new Group(),plainSamples:()=>[]});
    const warmed=[];rack.traverse(o=>{if(o.material===wings)warmed.push(o)});
    assert.ok(warmed.some(o=>o.isInstancedMesh)&&warmed.some(o=>!o.isInstancedMesh));
  }finally{kit.dispose();}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,Scene} from 'three';
import {addFrostbiteGlacierFascia} from '../src/courses/frostbite-glacier-fascia.ts';
import {createFrostbiteRaceScene} from '../src/frostbite-race-scene.ts';

test('only the side material of glacier ridge receives the existing ice quality switch',()=>{
  const scene=createFrostbiteRaceScene(new Scene());
  try{
    const rails=[];
    scene.group.traverse(o=>{if(o.name==='structure-rails')rails.push(o);});
    assert.equal(rails.length,3);
    const target=rails.find(o=>o.parent.name==='glacier-ridge');
    assert.ok(target);
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
    target.material.onBeforeCompile(shader,null);
    assert.match(shader.fragmentShader,/atlasGlacierFasciaEnabled/);
    assert.match(shader.fragmentShader,/fwidth/);
    assert.match(shader.vertexShader,/atlasGlacierFasciaPoint\s*=\s*fasciaPosition\.xyz/);
    assert.doesNotMatch(shader.vertexShader,/modelMatrix/);
    assert.equal(shader.uniforms.atlasGlacierFasciaEnabled.value,1);
    scene.update(3470,'low',0,false);
    assert.equal(shader.uniforms.atlasGlacierFasciaEnabled.value,0);
    scene.update(3470,'high',0,false);
    assert.equal(shader.uniforms.atlasGlacierFasciaEnabled.value,1);
    for(const o of rails.filter(o=>o!==target)){
      const other={uniforms:{},vertexShader:'',fragmentShader:''};
      o.material.onBeforeCompile(other,null);
      assert.equal(other.uniforms.atlasGlacierFasciaEnabled,undefined);
    }
  }finally{scene.dispose();}
});
test('fascia is opaque and does not swap the base rail material',()=>{
  const mat=new MeshStandardMaterial({color:'#eef7ff'});
  addFrostbiteGlacierFascia(mat,{value:1});
  assert.equal(mat.transparent,false);
  assert.equal(mat.depthWrite,true);
  assert.equal(mat.color.getHexString(),'eef7ff');
  mat.dispose();
});

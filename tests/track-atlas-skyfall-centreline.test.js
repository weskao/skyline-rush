import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { applySkyfallRoadFinish } from '../src/courses/skyfall-road-finish.ts';

test('Skyfall has distance-based dashed ground paint but no extra paint or draw on flight decks',()=>{
  for(const air of [false,true]){
    const mat=new MeshStandardMaterial();
    try{
      applySkyfallRoadFinish(mat,air);
      const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
      mat.onBeforeCompile(shader);
      assert.equal(shader.uniforms.skyfallFlightDeck.value,air?1:0);
      const s=shader.fragmentShader;
      assert.match(s,/centrePhase\s*=\s*abs\(fract\(along\s*\/\s*1\.2/);
      assert.match(s,/fwidth\(along\s*\/\s*1\.2\)/);
      assert.match(s,/centrePaint\s*=\s*\(1\.0\s*-\s*skyfallFlightDeck\)/);
      assert.match(s,/mix\(\s*diffuseColor\.rgb,\s*vec3\([^)]+\),\s*centrePaint\)/);
      assert.equal(mat.map,null);
      assert.equal(mat.transparent,false);
      assert.equal(mat.depthWrite,true);
    }finally{mat.dispose();}
  }
});

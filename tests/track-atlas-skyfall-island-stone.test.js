import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, ShaderLib } from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

test('damp split stone is shaded in the existing island material only at Medium and High',()=>{
  const worlds=['low','medium','high'].map(tier=>createSkyfallWorld(new Scene(),tier));
  try{
    for(const [i,w] of worlds.entries()){
      const mat=w.group.getObjectByName('Skyfall playable hanging island meshes').material;
      const turf=w.group.getObjectByName('Skyfall playable island terraces').material;
      assert.equal(mat.map,null);
      assert.equal(mat.transparent,false);
      assert.equal(mat.depthWrite,true);
      assert.ok(mat.vertexColors);
      const key=mat.customProgramCacheKey();
      assert.doesNotMatch(turf.customProgramCacheKey(),/skyfall-island-lithology/);
      if(i===0)assert.doesNotMatch(key,/skyfall-island-lithology/);
      else {
        assert.match(key,/skyfall-island-lithology/);
        const s={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
        mat.onBeforeCompile(s);
        assert.match(s.vertexShader,/instanceMatrix \* stonePoint/);
        assert.match(s.fragmentShader,/fwidth\(strataBand\)/);
        assert.match(s.fragmentShader,/fwidth\(fracturePhase\)/);
        assert.match(s.fragmentShader,/rimMoss\s*=\s*vSkyfallStoneRim\s*\*/);
        assert.doesNotMatch(s.fragmentShader,/totalEmissiveRadiance\s*[+*/]=|diffuseColor\.a\s*[+*/]=/);
      }
    }
  }finally{worlds.forEach(w=>w.dispose());}
});

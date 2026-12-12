import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, ShaderLib } from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('finite detailed Aurora firs shade snow and needles with bounded needle geometry and the original Low shader',()=>{
  const road=classicRoadRoute('aurora');
  const kit=createClassicTrackScenery(new Scene());
  try {
    const [needles,,snow]=kit.groups.aurora.children;
    kit.update('aurora',road,1090,'low',true);
    const stock=[needles,snow].map(m=>({hook:m.material.onBeforeCompile, key:m.material.customProgramCacheKey(), index:[...m.geometry.index.array],size:m.geometry.attributes.position.count}));
    kit.update('aurora',road,1090,'high',true);
    for(const [i,mesh] of [needles,snow].entries()) {
      const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
      mesh.material.onBeforeCompile(shader);
      assert.match(shader.fragmentShader,/atlasFirTwigDensity/,'the shader should distinguish lit snow pockets and under-bough shadows');
      assert.match(shader.vertexShader,/atlasFirLocal = position/);
      assert.match(shader.vertexShader,/instanceMatrix\[3\]/,'tree grain is stable through group rebasing');
      assert.match(shader.fragmentShader,i ? /atlasFirGlacierSnow/ : /atlasFirNeedleDark/);
      if(i){
        assert.deepEqual([...mesh.geometry.index.array],stock[i].index);
        assert.equal(mesh.geometry.attributes.position.count,stock[i].size);
      }else{
        assert.equal(mesh.geometry.index.count,stock[0].index.length+28*3);
        assert.equal(mesh.geometry.attributes.position.count,stock[0].size+16);
      }
      assert.ok(mesh.material.depthWrite&&!mesh.material.transparent);
      assert.equal(mesh.material.map,null);
      assert.notEqual(mesh.material.customProgramCacheKey(),stock[i].key);
    }
    for(const [quality,finite] of [['low',true],['high',false]]) {
      kit.update('aurora',road,1090,quality,finite);
      for(const [i,m] of [needles,snow].entries()) {
        assert.equal(m.material.onBeforeCompile,stock[i].hook);
        assert.equal(m.material.customProgramCacheKey(),stock[i].key);
        assert.deepEqual([...m.geometry.index.array],stock[i].index);
        assert.equal(m.geometry.attributes.position.count,stock[i].size);
      }
    }
  } finally {kit.dispose();}
});

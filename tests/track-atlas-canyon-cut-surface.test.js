import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, MeshStandardMaterial, Scene, ShaderLib } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { applyCanyonLithicPatina } from '../src/canyon-rock-patina.ts';

test('weathered Canyon entry joints are a stationary fragment-only accent on the original stock geometry',()=>{
  const scene=new Scene(),kit=createClassicTrackScenery(scene),route=classicRoadRoute('canyon');
  const [ledge]=kit.groups.canyon.children;
  const base=new MeshStandardMaterial(),m=new Matrix4();
  const compile=material=>{
    const s={...ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(s);
    return s;
  };
  try {
    applyCanyonLithicPatina(base,{value:1});
    const stock=compile(base);
    kit.update('canyon',route,900,'high',true);
    ledge.getMatrixAt(2,m);const expected=m.toArray();
    const high=compile(ledge.material);
    assert.match(high.fragmentShader,/canyonCutFracture/);
    assert.match(high.fragmentShader,/canyonCutWeatherWindow/);
    assert.match(high.fragmentShader,/fwidth\(canyonCutJointPhase\)/);
    assert.doesNotMatch(stock.fragmentShader,/canyonCutFracture/);
    assert.equal(high.vertexShader,stock.vertexShader,'do not move the rocks in the shaders');
    assert.notEqual(ledge.material.customProgramCacheKey(),base.customProgramCacheKey());
    kit.update('canyon',route,900,'low',true);
    ledge.getMatrixAt(2,m);assert.deepEqual(m.toArray(),expected);
    assert.equal(high.uniforms.atlasSandstoneDetail.value,0);
    kit.update('canyon',route,900,'high',false);
    assert.doesNotMatch(compile(ledge.material).fragmentShader,/canyonCutFracture/,'Endless keeps stock shading');
  }finally{kit.dispose();base.dispose();}
});

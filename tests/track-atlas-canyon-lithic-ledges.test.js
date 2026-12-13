import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, ShaderLib } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';

test('Canyon near ledges reuse the cliff surface in finite races and return to the original Endless surface',()=>{
  const scenery=createClassicTrackScenery(new Scene()), route=classicRoadRoute('canyon');
  const [body,cap,edge,rail]=scenery.groups.canyon.children, rocks=[body,cap,edge];
  const materials=rocks.map(x=>x.material);
  const compile =()=>{const s={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,
    fragmentShader:ShaderLib.standard.fragmentShader};
    body.material.onBeforeCompile(s);return s;
  };
  try{
    scenery.update('canyon',route,675,'high',false);
    const endless=compile().fragmentShader;
    assert.doesNotMatch(endless,/canyonLithicMottle/);
    scenery.update('canyon',route,675,'high',true);
    const finite=compile();
    assert.match(finite.fragmentShader,/canyonLithicMottle/);
    assert.equal(finite.uniforms.atlasSandstoneDetail.value,1);
    assert.deepEqual(rocks.map(x=>x.material),materials,'no material allocations on camera or mode changes');
    const versions=materials.map(m=>m.version);
    scenery.update('canyon',route,690,'medium',true);
    assert.deepEqual(materials.map(m=>m.version),versions,'only mode changes invalidate shader programs');
    assert.equal(finite.uniforms.atlasSandstoneDetail.value,.65);
    scenery.update('canyon',route,675,'low',true);
    assert.equal(finite.uniforms.atlasSandstoneDetail.value,0);
    assert.doesNotMatch(rail.material.customProgramCacheKey(),/canyon-/);
    scenery.update('canyon',route,675,'high',false);
    assert.equal(compile().fragmentShader,endless);
    assert.deepEqual(rocks.map(x=>x.material),materials);
  } finally { scenery.dispose(); }
});

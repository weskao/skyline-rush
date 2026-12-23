import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { AURORA_ICE_GLARE, AURORA_ROAD_COLOR, AURORA_ROAD_ROUGHNESS } from '../src/aurora-road-surface.ts';
import { AURORA_ROAD_MIRROR_EMISSION } from '../src/aurora-road-mirror.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';

test('ordinary Aurora asphalt carries a meltwater film that mirrors the curtains, like the ice', () => {
  // The concept road is dark and wet from the start line to the finish, not only on the two ice sectors.
  assert.match(AURORA_ROAD_COLOR,/auroraMelt\s*=\s*\(1\.-atlasBlackIce\)/,'ice keeps its own glaze');
  assert.match(AURORA_ROAD_COLOR,/diffuseColor\.rgb[^;]*auroraMelt/);
  assert.match(AURORA_ROAD_ROUGHNESS,/roughnessFactor[^;]*auroraMelt/);
  assert.match(AURORA_ROAD_COLOR,/auroraWetSheen\s*=\s*max\(atlasBlackIce,\s*auroraMelt\)/);
  assert.match(AURORA_ROAD_MIRROR_EMISSION,/auroraWetSheen\s*>\s*0\./);
  assert.match(AURORA_ROAD_MIRROR_EMISSION,/iceMirror\s*=[^;]*auroraWetSheen/);
  assert.doesNotMatch(AURORA_ROAD_COLOR+AURORA_ROAD_ROUGHNESS+AURORA_ICE_GLARE,/sampler2D|texture2D|atlasRoadDustClock/);
});

test('the direct-glare limit covers the second ice sector and the wet asphalt, not only the lakeshore', () => {
  // 7.760 km showed a white patch on the left lanes: that sector had the glossy ice without the limit.
  assert.match(AURORA_ICE_GLARE,/if\s*\(auroraWetSheen\s*>\s*0\.0\)/);
  assert.match(AURORA_ICE_GLARE,/directSpecular\s*\*=\s*mix\([^;]*auroraWetSheen\)/);
});

test('the film exists only on the finite Medium and High race and shares the one road program', () => {
  const material = new MeshStandardMaterial(), stock = material.onBeforeCompile;
  try {
    setAtlasRoadSurface(material,'aurora','high',0,600);
    const shader = { uniforms:{}, vertexShader:'#include <uv_vertex>', fragmentShader:'#include <color_fragment>' };
    material.onBeforeCompile(shader,undefined);
    const gated = shader.fragmentShader.split('if (atlasRoadIceOrigin.y > .5) {')[1] ?? '';
    assert.match(gated,/auroraMelt\s*=/,'endless and manual weather leave the mask at zero');
    const key = material.customProgramCacheKey();
    assert.equal(setAtlasRoadSurface(material,'taipei','high'),false);
    assert.equal(material.customProgramCacheKey(),key);
    assert.equal(shader.uniforms.atlasRoadIceOrigin.value.y,0);
    setAtlasRoadSurface(material,'aurora','low',0,600);
    assert.equal(material.onBeforeCompile,stock);
  } finally { material.dispose(); }
});

test('Low and every other track never run the Aurora film', () => {
  const aurora = AURORA_ROAD_COLOR.slice(AURORA_ROAD_COLOR.indexOf('if (atlasRoadIceOrigin.y > .5) {'));
  assert.equal(AURORA_ROAD_COLOR.match(/auroraMelt\s*=\s*[^;]+;/g).length,2,'one zero, one gated value');
  assert.match(aurora,/auroraMelt\s*=\s*\(1\./);
  for (const id of Object.keys(RACE_TRACKS)) {
    const material = new MeshStandardMaterial(), stock = material.onBeforeCompile;
    try {
      setAtlasRoadSurface(material,id,'low',0,600);
      assert.equal(material.onBeforeCompile,stock,`${id}: Low keeps the stock road program`);
      if (id === 'aurora' || !setAtlasRoadSurface(material,id,'high',0)) continue;
      const shader = { uniforms:{}, vertexShader:'#include <uv_vertex>', fragmentShader:'#include <color_fragment>' };
      material.onBeforeCompile(shader,undefined);
      assert.equal(shader.uniforms.atlasRoadIceOrigin.value.y,0,`${id}: the film's gate is closed`);
      assert.equal(shader.uniforms.atlasAuroraRoadClock.value.y,0,`${id}: the curtain mirror is off`);
    } finally { material.dispose(); }
  }
});

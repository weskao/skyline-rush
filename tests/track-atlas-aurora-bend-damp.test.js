import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MeshStandardMaterial } from 'three';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';

test('Aurora fir bend has static damp charcoal streaks on normal pavement, not another ice sector', () => {
  const mat = new MeshStandardMaterial();
  try {
    setAtlasRoadSurface(mat,'aurora','high',0,3073);
    const shader={uniforms:{},vertexShader:'#include <uv_vertex>',
      fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>'};
    mat.onBeforeCompile(shader,undefined);
    assert.match(shader.fragmentShader,/auroraBendSpan[^;]*smoothstep\(2980\.,[\s\S]*?station\)/);
    assert.match(shader.fragmentShader,/auroraBendWet\s*=\s*auroraBendSpan[^;]*\(1\.-atlasBlackIce\)/);
    assert.match(shader.fragmentShader,/diffuseColor.rgb[^;]*auroraBendWet/);
    assert.match(shader.fragmentShader,/roughnessFactor[^;]*auroraBendWet/);
    assert.deepEqual(shader.uniforms.atlasRoadIceRanges.value.toArray(),[900,1680,7760,8550]);
    const block=shader.fragmentShader.split('float auroraBendSpan')[1]?.split('const float auroraGalleryFrom')[0] ?? '';
    assert.doesNotMatch(block,/atlasRoadDustClock/);
    const state=shader.uniforms.atlasRoadIceOrigin, version=mat.version;
    setAtlasRoadSurface(mat,'aurora','medium',0,NaN);
    assert.equal(state.value.y,0,'non-track weather keeps the stock unglazed ribbon');
    assert.equal(mat.version,version);
    const low={uniforms:{},vertexShader:'',fragmentShader:'#include <color_fragment>'};
    setAtlasRoadSurface(mat,'aurora','low',0,3100);
    mat.onBeforeCompile(low,undefined);
    assert.doesNotMatch(low.fragmentShader,/auroraBendWet/);
    assert.equal(mat.map,null);
    assert.equal(mat.transparent,false);
  } finally { mat.dispose(); }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';

test('Aurora only runs frost and damp material work in their existing spans', () => {
  const mat=new MeshStandardMaterial();
  try {
    setAtlasRoadSurface(mat,'aurora','high',-1,1100);
    const shader={uniforms:{},vertexShader:'#include <uv_vertex>',
      fragmentShader:'#include <color_fragment>\n#include <emissivemap_fragment>\n#include <roughnessmap_fragment>'};
    mat.onBeforeCompile(shader,undefined);
    const source=shader.fragmentShader;
    const ice=source.match(/if \(atlasBlackIce > 0\.\) \{([^{}]+)\}/);
    assert.ok(ice,'zero mask must skip the ice-only material work');
    assert.match(ice[1],/atlasIceScratch\s*=/);
    assert.match(ice[1],/glazeGrain\s*=/);
    assert.match(ice[1],/diffuseColor\.rgb.*atlasBlackIce/);
    assert.doesNotMatch(ice[1],/\bfwidth\s*\(/,'scratch AA stays outside the fragment-varying branch');
    assert.ok(source.indexOf('fwidth(iceScratchCell)') < ice.index);
    assert.ok(source.indexOf('float atlasReflectorBay') > ice.index+ice[0].length,'non-ice reflector glints remain enabled');
    const wet=source.match(/if \(auroraBendSpan > 0\.\) \{([^{}]+)\}/);
    assert.ok(wet,'ordinary tarmac skips the S-bend film');
    assert.match(wet[1],/auroraBendDrainage\s*=/);
    assert.match(wet[1],/diffuseColor\.rgb.*auroraBendWet/);
    assert.doesNotMatch(wet[1],/\bfwidth\s*\(/,'wick AA stays outside the fragment-varying branch');
    assert.ok(source.indexOf('fwidth(auroraBendWick)') < wet.index);
    assert.deepEqual(shader.uniforms.atlasRoadIceRanges.value.toArray(),[900,1680,7760,8550]);
  } finally { mat.dispose(); }
});

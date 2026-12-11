import test from 'node:test';
import assert from 'node:assert/strict';
import {createStormlineSignMaterial} from '../src/courses/stormline-sign-face.ts';

test('the existing neon sign material masks its front without a texture or extra glow pass',()=>{
  const detail={value:1};
  const mat=createStormlineSignMaterial(detail);
  assert.equal(mat.map,null);
  assert.equal(mat.emissiveMap,null);
  assert.equal(mat.transparent,false);
  assert.equal(mat.emissive.getHex(),0xb65def);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',
    fragmentShader:'#include <color_fragment>\n#include <emissivemap_fragment>'};
  mat.onBeforeCompile(shader,null);
  assert.equal(shader.uniforms.atlasStormSignDetail,detail);
  assert.match(shader.vertexShader,/atlasStormSignUV = uv/);
  assert.match(shader.fragmentShader,/atlasStormSignDetail\s*>\s*\.5/);
  assert.match(shader.fragmentShader,/totalEmissiveRadiance\s*=/);
  assert.match(shader.fragmentShader,/fwidth/);
  mat.dispose();
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { dressMonsoonGorge, MONSOON_FALLS_STATION } from '../src/courses/monsoon-gorge.ts';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

test('dry basalt stratification belongs only to the native opaque gorge backing in Medium and High', t => {
  const span = createMonsoonRuinsChunk({ from: 6720, to: 6960, quality: 'high' });
  const adjacent = createMonsoonRuinsChunk({ from: 6960, to: 7200, quality: 'high' });
  t.after(() => { span.dispose(); adjacent.dispose(); });
  const banks = span.group.children.filter(o => o.name === 'monsoon-jungle-river-valley-terrain');
  const [left, right] = banks;
  const tag = right.geometry.getAttribute('monsoonGorgeRock');
  assert.ok(tag?.normalized && tag.array instanceof Uint8Array, 'the shared bank should distinguish only its gorge triangles');
  assert.ok(left.geometry.getAttribute('monsoonGorgeRock').array.every(v => v === 0));
  assert.equal(adjacent.group.getObjectByName('monsoon-jungle-river-valley-terrain').geometry.getAttribute('monsoonGorgeRock'), undefined);
  const xyz = [];
  dressMonsoonGorge(MONSOON_FALLS_STATION - 1, MONSOON_FALLS_STATION + 1, 1, xyz, [], []);
  const p = right.geometry.getAttribute('position'), first = tag.array.indexOf(255);
  assert.ok(first >= 0);
  for (let i = 0; i < tag.count; i++) assert.equal(tag.array[i], i >= first && i < first + xyz.length / 3 ? 255 : 0);
  assert.deepEqual(Array.from(p.array.slice(first * 3, first * 3 + 30)), Array.from(new Float32Array(xyz.slice(0, 30))));
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  right.material.onBeforeCompile(shader, undefined);
  assert.match(shader.fragmentShader, /gorgeDryFlank/);
  assert.match(shader.fragmentShader, /vMonsoonGorgeRock > \.5/);
  const waterfall = span.group.getObjectByName('animated-waterfall-cascade');
  assert.doesNotMatch(waterfall.material.fragmentShader, /gorgeDryFlank/);
  const baselineMaterial = adjacent.group.getObjectByName('monsoon-jungle-river-valley-terrain').material;
  const baselineLow = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  baselineMaterial.onBeforeCompile(baselineLow, undefined);
  for (const [quality, expected] of [['high', 1], ['low', 0], ['medium', 1]]) {
    span.update(80, true, quality);
    assert.equal(shader.uniforms.monsoonGroundMix.value, expected);
    const switched = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    right.material.onBeforeCompile(switched, undefined);
    if (expected) assert.match(switched.fragmentShader, /gorgeDryFlank/);
    else {
      assert.equal(switched.vertexShader, baselineLow.vertexShader);
      assert.equal(switched.fragmentShader, baselineLow.fragmentShader);
      assert.equal(right.material.customProgramCacheKey(), baselineMaterial.customProgramCacheKey());
    }
  }
});

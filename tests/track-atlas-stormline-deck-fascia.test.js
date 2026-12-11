import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { addStormlineShortcutSoffit } from '../src/courses/stormline-shortcut-soffit.ts';

test('floodway fascia is non-emissive steel with a thin retained guide, only on first-deck longitudinal faces',()=>{
  const material = new MeshStandardMaterial();
  const enabled = { value: 1 };
  const span = [2026, 3193];
  addStormlineShortcutSoffit(material, enabled, span);
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader: '#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>',
  };
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.atlasStormlineSoffit,enabled);
  assert.deepEqual(shader.uniforms.atlasStormlineFirstSoffitSpan.value,span);
  assert.match(shader.fragmentShader,/bool stormlineFirstFascia = stormlineFirstDeck\s*&& vStormlineSoffit\.y >= 2\. && vStormlineSoffit\.y <= 3\.;/);
  assert.match(shader.fragmentShader,/if \(stormlineFirstFascia\) \{\s*diffuseColor\.rgb = mix/);
  assert.match(shader.fragmentShader,/if \(stormlineFirstFascia\) \{\s*totalEmissiveRadiance \*= \.14;[\s\S]*?\bstormlineFasciaGuide\b/);
  assert.equal(material.depthWrite,true);
  assert.equal(material.transparent,false);
  material.dispose();
});

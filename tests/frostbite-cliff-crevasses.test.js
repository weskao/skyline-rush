import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { frostbiteWaterfallStrata } from '../src/courses/frostbite-waterfall.ts';

test('deep glacier crevasses keep broken teal lips, use stable metre-scale shading, and only tint exposed ice',()=>{
  const terrain=new MeshStandardMaterial({vertexColors:true});
  const material=frostbiteWaterfallStrata(terrain);
  try {
    const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>'};
    material.onBeforeCompile(shader,undefined);
    assert.notEqual(material.customProgramCacheKey(),terrain.customProgramCacheKey());
    const {fragmentShader}=shader;
    // Screen derivatives must be evaluated before the fragment-mask branch,
    // so adjoining UV regions and distant silhouettes do not shimmer.
    const derivative=fragmentShader.indexOf('fwidth(crevasseField)');
    const open=fragmentShader.indexOf('if (exposedCliff > 0.0)');
    const next=fragmentShader.indexOf('if (exposedCurtain > 0.0)');
    assert.ok(derivative>=0 && derivative<open && next>open);
    const cliff=fragmentShader.slice(open,next);
    assert.match(cliff,/float recess = exposedCliff\s*\*/);
    assert.match(cliff,/float tealLip = exposedCliff\s*\*/);
    assert.match(cliff,/diffuseColor\.rgb.*recess/);
    assert.doesNotMatch(fragmentShader,/totalEmissiveRadiance|diffuseColor\.a/);
    assert.equal(material.transparent,false);
    assert.equal(material.depthWrite,true);
  } finally{material.dispose();terrain.dispose();}
});

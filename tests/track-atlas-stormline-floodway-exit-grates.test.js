import assert from 'node:assert/strict';
import test from 'node:test';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad } from '../src/courses/stormline-course-graph.ts';

test('downstream grates reuse opaque asphalt and absolute station across split chunks', () => {
  const toggle = { value: 1 };
  const inspect = (edge, from, to, quality) => {
    const chunk = createStormlineChunk(edge,from,to,sampleStormlineRoad,quality,undefined,toggle);
    const mesh = chunk.group.getObjectByName('stormline:road:' + edge);
    const shader = { uniforms:{}, vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>' };
    mesh.material.onBeforeCompile(shader,{});
    return { chunk,mesh,shader };
  };
  const rows = [
    inspect('hairpin-west',84,144,'high'), inspect('hairpin-west',144,300,'medium'),
    inspect('hairpin-west',84,144,'low'), inspect('hairpin-west',2172,2176,'high'),
    inspect('flood-street',84,144,'high'),
  ];
  const [a,b,low,off,flood] = rows;
  try {
    for (const row of [a,b]) {
      assert.match(row.shader.fragmentShader,/atlasFloodExitGrate/);
      assert.equal(row.shader.uniforms.atlasStormCurveEnabled,toggle);
      assert.deepEqual(row.shader.uniforms.atlasFloodExitGrateSpan.value,[96,2170]);
      assert.match(row.shader.fragmentShader,/vStormCurveStation/);
      assert.equal(row.mesh.material.transparent,false);
      assert.equal(row.mesh.material.map,null);
      assert.equal(row.chunk.group.children.filter(o=>o.name===row.mesh.name).length,1);
    }
    for (const row of [low,off,flood]) assert.doesNotMatch(row.shader.fragmentShader,/atlasFloodExitGrate/);
    assert.deepEqual(a.mesh.geometry.attributes.position.array,low.mesh.geometry.attributes.position.array);
    assert.deepEqual(a.mesh.geometry.index.array,low.mesh.geometry.index.array);
    const sa = a.mesh.geometry.getAttribute('atlasStormCurveStation');
    const sb = b.mesh.geometry.getAttribute('atlasStormCurveStation');
    assert.equal(sa.getX(sa.count-1),sb.getX(0));
    assert.notEqual(a.mesh.material.customProgramCacheKey(),off.mesh.material.customProgramCacheKey());
  } finally { for (const row of rows) row.chunk.dispose(); }
});

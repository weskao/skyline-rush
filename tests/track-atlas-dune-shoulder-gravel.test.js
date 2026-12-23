import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, ShaderLib } from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { DUNE_CHUNK_METRES } from '../src/course-race-scene.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

const length = id => routeLength(graph, id), sample = (id, s) => sampleRoute(graph, id, s);
const compile = material => {
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader, undefined);
  return shader;
};

test('every Dune shoulder carries gravel from the pavement out, inside its one opaque draw', () => {
  const scene = new Scene();
  for (const { id } of graph.edges) for (let from = 0; from < length(id); from += DUNE_CHUNK_METRES) {
    const to = Math.min(length(id), from + DUNE_CHUNK_METRES);
    const chunk = createDuneTempestVisualChunk(scene, id, from, to, length, sample, 'high');
    try {
      for (const { geometry, material } of chunk.group.children.filter(node => node.name === 'Dune shoulder')) {
        const mask = geometry.getAttribute('duneGravel');
        assert.ok(mask, `${id}/${from} has a gravel mask`);
        assert.equal(mask.count, geometry.getAttribute('position').count);
        const ribbon = geometry.userData.barrierVertexBase ?? geometry.userData.ribbonVertices;
        const own = Array.from({ length: ribbon }, (_, i) => mask.getX(i));
        assert.ok(own.every((v, i) => v === (i % 4 === 1 || i % 4 === 2 ? 1 : 0)), 'full at the pavement, none at the sand');
        for (let i = ribbon; i < geometry.userData.formationEnd; i++) assert.equal(mask.getX(i), 0, 'added stone stays clean');
        assert.ok(!material.transparent && !material.map && material.depthWrite);
        const strength = compile(material).uniforms.atlasDuneGravel;
        chunk.update(0, 'low', false); assert.equal(strength.value, 0, 'Low keeps the plain shoulder');
        chunk.update(0, 'medium', false); assert.ok(strength.value > .4 && strength.value < 1);
        chunk.update(0, 'high', true); assert.equal(strength.value, 1, 'Reduced Motion keeps the still gravel');
      }
    } finally { chunk.dispose(); }
  }
});

test('the Dune gravel stands still, fades before it can shimmer and uses no texture', async () => {
  const { applyDuneShoulderGravel } = await import('../src/courses/dune-shoulder-gravel.ts');
  const material = {}; applyDuneShoulderGravel(material, { value: 1 });
  const { fragmentShader: code } = compile(material);
  const own = code.slice(code.indexOf('float gravelHash'), code.indexOf('gravelLean.x, 0.0')).replace(/#include <[^>]+>/g, '');
  assert.match(own, /fine = 1\.0 - smoothstep\([^)]*footprint\), coarse = 1\.0 - smoothstep\([^)]*footprint\)/);
  assert.match(own, /small\.z \*= fine/); assert.match(own, /large\.z \*= coarse/);
  assert.doesNotMatch(own, /texture|time|clock/i);
});

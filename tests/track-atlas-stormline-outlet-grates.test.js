import assert from 'node:assert/strict';
import test from 'node:test';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { STORMLINE_COURSE_GRAPH, sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';
import { stormlineKerbStation } from '../src/courses/stormline-kerb.ts';

const SPACING = 72, HALF = 2.8, CHUNK = 300; // metres: grate rhythm, half a frame, the race's chunk
const STREETS = [['hairpin-west', 3223], ['north-arterial', 5399]]; // both start at this route metre
const KM = [3.367, 3.439, 3.511, 3.583, 3.655, 3.727, 3.799, // as before
  3.871, 3.943, 4.015, 4.087, 4.159, 4.231, 4.303, 4.375, 4.447, 4.519, 4.591, 4.663, 4.735, 4.807, 4.879, 4.951,
  5.023, 5.095, 5.167, 5.239, 5.311, 5.383, 5.471, 5.543, 5.615, 5.687, 5.759, 5.831, 5.903, 5.975, 6.047, 6.119,
  6.191, 6.263, 6.335];

const sites = STREETS.flatMap(([edge, start]) => Array.from(
  { length: Math.floor(stormlineRoadLength(edge) / SPACING) + 1 },
  (_, i) => ({ edge, s: i * SPACING, km: Math.round(start + i * SPACING) / 1000 })));

function shaderAt(edge, s, quality) {
  const length = stormlineRoadLength(edge), from = Math.floor(s / CHUNK) * CHUNK;
  const chunk = createStormlineChunk(edge, from, Math.min(length, from + CHUNK), sampleStormlineRoad, quality);
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader: '#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>' };
  chunk.group.getObjectByName('stormline:road:' + edge).material.onBeforeCompile(shader, {});
  chunk.dispose();
  return shader;
}
function drawn(quality) {
  return sites.filter(({ edge, s }) => {
    const span = shaderAt(edge, s, quality).uniforms.atlasFloodExitGrateSpan?.value;
    if (!span) return false;
    const inside = [s - HALF, s + HALF].map(at => at >= span[0] && at < span[1]);
    assert.equal(inside[0], inside[1], `a grate is cut in half at ${edge} ${s} m`);
    return inside[0];
  });
}

test('the kerb grates below the flood outlet run on to the 6.388 km corner', () => {
  for (const quality of ['medium', 'high']) {
    const km = drawn(quality).map(site => site.km);
    assert.deepEqual(KM.filter(at => !km.includes(at)), [], `${quality}: stations without a grate`);
    assert.deepEqual(km.filter(at => !KM.includes(at)), [], `${quality}: stations that must stay plain`);
  }
  assert.deepEqual(drawn('low'), []);
});

test('every grate sits on an uncut kerb, clear of the street corners and both shortcuts', () => {
  for (const { edge, s, km } of drawn('high')) {
    const { width, mode } = STORMLINE_COURSE_GRAPH.edges.find(e => e.id === edge);
    assert.equal(mode, 'ground'); // no jump gap
    for (const side of [1, -1]) for (const at of [s - HALF, s + HALF]) {
      assert.equal(stormlineKerbStation(edge, side, at), at, `the kerb is cut for a corner at ${km} km`);
      const { point: middle, right } = sampleStormlineRoad(edge, at);
      const point = { x: middle[0] + right[0] * side * width / 2, z: middle[2] + right[2] * side * width / 2 };
      for (const other of STORMLINE_COURSE_GRAPH.edges) if (other.id !== edge) {
        for (let t = 0; t <= stormlineRoadLength(other.id); t += 2) {
          const p = sampleStormlineRoad(other.id, t).point;
          assert.ok(Math.hypot(p[0] - point.x, p[2] - point.z) > other.width / 2 + 4, `${other.id} cuts the kerb at ${km} km`);
        }
      }
    }
  }
});

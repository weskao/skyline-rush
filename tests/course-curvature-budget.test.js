import test from 'node:test';
import assert from 'node:assert/strict';
import * as route from '../src/course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as DUNE } from '../src/courses/dune-tempest-runtime-adapter.ts';

import { PLAYABLE_COURSE_GRAPH as SKYFALL } from '../src/courses/skyfall-archipelago-runtime-adapter.ts';

// The RED baseline can exercise its existing full sampler instead of failing at import.
const read = route.sampleRouteCurvature ?? ((...args) => route.sampleRoute(...args).curvature);

test('a warmed curvature-only sample does not construct an orientation', t => {
  const edge = DUNE.groundRoute[0], ds = route.routeSampleDistances(DUNE, edge);
  const distances = ds.slice(1).map((to, i) => (to + ds[i]) / 2);
  const expected = distances.map(s => route.sampleRoute(DUNE, edge, s).curvature);
  const original = Math.hypot, calls = t.mock.method(Math, 'hypot', (...axes) => original(...axes));
  assert.deepEqual(distances.map(s => read(DUNE, edge, s)), expected);
  assert.equal(calls.mock.callCount(), 0, 'a cached curvature read needs no orientation roots');
});

test('curvature matches the canonical sampler at every knot, branch and clamped boundary', () => {
  for (const graph of [DUNE, SKYFALL]) for (const { id } of graph.edges) {
    const ds = route.routeSampleDistances(graph, id);
    for (const s of [-1, NaN, Infinity, ...ds, ds.at(-1) + 1])
      assert.equal(read(graph, id, s), route.sampleRoute(graph, id, s).curvature, id + ' @ ' + s);
  }
});

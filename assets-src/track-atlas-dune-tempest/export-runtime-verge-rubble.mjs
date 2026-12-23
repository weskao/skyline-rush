// Exact broken-sandstone falls and roadside stacks, read chunk by chunk as the race streams them.
import { duneRoadsideStacks } from '../../src/courses/dune-roadside-stacks.ts';
import { duneVergeRubble } from '../../src/courses/dune-verge-rubble.ts';
import { DUNE_CHUNK_METRES } from '../../src/course-race-scene.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength, sampleRoute } from '../../src/course-route-frame.ts';

const PARTS = {
  'Dune verge rubble': duneVergeRubble,
  'Dune roadside stacks': (...chunk) => duneRoadsideStacks(...chunk)?.colors,
};
const sections = [];
for (const [part, build] of Object.entries(PARTS)) for (const { id, width } of graph.edges) {
  const points = [], indices = [], colors = [], length = routeLength(graph, id);
  for (let from = 0; from < length; from += DUNE_CHUNK_METRES) {
    const p = [], i = [], base = points.length / 3;
    const c = build(id, from, Math.min(length, from + DUNE_CHUNK_METRES), length, width,
      (edge, s) => sampleRoute(graph, edge, s), p, i);
    if (!c) continue;
    for (const v of p) points.push(v);
    for (const v of c) colors.push(v);
    for (const v of i) indices.push(v + base);
  }
  if (points.length) sections.push({ id, part, points, indices, colors });
}
process.stdout.write(JSON.stringify(sections));

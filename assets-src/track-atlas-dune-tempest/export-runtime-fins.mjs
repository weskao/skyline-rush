// Exact scene geometry used by Blender's editable authoring export.
import { Group } from 'three';
import { addDuneSandstoneFins } from '../../src/courses/dune-sandstone-fins.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength, sampleRoute } from '../../src/course-route-frame.ts';

const output = {};
for (const edgeId of ['rock-gate-descent', 'canyon-approach']) {
  const group = new Group(), run = routeLength(graph, edgeId);
  addDuneSandstoneFins(group, edgeId, 0, run, run, (id,s)=>sampleRoute(graph,id,s));
  const mesh = group.children[0], geo = mesh.geometry;
  output[edgeId] = {
    points: Array.from(geo.attributes.position.array),
    colors: Array.from(geo.attributes.color.array),
    faces: Array.from(geo.index.array),
    verticesPerFin: 40,
  };
  geo.dispose();
  mesh.material.dispose();
}
process.stdout.write(JSON.stringify(output));

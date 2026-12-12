import assert from 'node:assert/strict';
import test from 'node:test';
import { routeLength } from '../src/course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { dunePavementUV, isDuneWeatheredPavement } from '../src/courses/dune-weathered-road.ts';

test('Dune mainline has a continuous weathered pavement, including the opening and dune crests',()=>{
  let previous=null;
  for(const edgeId of graph.groundRoute){
    assert.ok(isDuneWeatheredPavement(edgeId),`${edgeId} has no readable paved mainline`);
    const uv=dunePavementUV(edgeId,0,routeLength(graph,edgeId),2);
    if(previous!==null)assert.equal(uv.getY(0),previous,`${edgeId} reseeds the marking phase`);
    previous=uv.getY(4);
  }
  assert.ok(previous>400,'mainline samples cover the race distance');
  for(const {id} of graph.edges.filter(e=>!graph.groundRoute.includes(e.id))) {
    assert.equal(isDuneWeatheredPavement(id),false,`${id} off-road branch must stay visibly distinct`);
  }
});

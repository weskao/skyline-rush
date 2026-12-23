import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

const sample=(id,s)=>sampleRoute(graph,id,s), length=id=>routeLength(graph,id);

test('every Dune branch deck yields to the main pavement it leaves from, so the fork never shimmers',()=>{
  const onMain=edge=>graph.groundRoute.includes(edge.id);
  const branches=graph.edges.filter(edge=>!onMain(edge));
  assert.deepEqual(branches.map(edge=>edge.id).sort(),['canyon-air-crossing','dry-wash-cut','dune-crest-cut']);
  for(const branch of branches){
    const main=graph.edges.find(edge=>onMain(edge)&&edge.from===branch.from);
    const decks=[main,branch].map(edge=>{
      const chunk=createDuneTempestVisualChunk(new THREE.Group(),edge.id,0,60,length,sample,'high');
      try{return chunk.group.getObjectByName('Dune road').material;}finally{chunk.dispose();}
    });
    // The first 24 m of both decks share one plane.
    for(let s=0;s<=24;s+=6)assert.ok(Math.abs(sample(branch.id,s).point[1]-sample(main.id,s).point[1])<.01,`${branch.id} ${s} m`);
    assert.equal(decks[0].polygonOffset,false,`${main.id} keeps its depth`);
    assert.ok(decks[1].polygonOffset&&decks[1].polygonOffsetFactor>0&&decks[1].polygonOffsetUnits>0,`${branch.id} fights ${main.id} for the same pixels`);
  }
});

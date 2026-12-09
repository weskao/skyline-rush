import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';
import { DUNE_TEMPEST_RACE } from '../src/courses/dune-tempest-race.ts';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';

const {graph}=DUNE_TEMPEST_RACE;
const length=id=>routeLength(graph,id);
const sample=(id,s)=>sampleRoute(graph,id,s);
const id='rock-gate-descent';
const make=(from,to,edge=id)=>createDuneTempestVisualChunk(new THREE.Group(),edge,from,to,length,sample,'medium');
const collect=chunk=>{
  const mesh=chunk.group.getObjectByName('Dune shoulder');
  const {position,color}=mesh.geometry.attributes;
  const start=mesh.geometry.userData.barrierVertexBase;
  assert.ok(start>0&&color);
  return [...position.array.slice(start*3)];
};
test('sandstone descent barriers share the opaque shoulder draw and stay fixed across streaming cuts',()=>{
  const chunks=[make(0,length(id)),make(0,173),make(173,length(id)),make(0,220,graph.groundRoute[0])];
  try {
    const [whole,a,b,early]=chunks;
    const mesh=whole.group.getObjectByName('Dune shoulder');
    assert.ok(mesh.material.vertexColors);
    assert.equal(mesh.material.transparent,false);
    const x=collect(whole);
    assert.ok(x.length>700);
    assert.deepEqual(x,[...collect(a),...collect(b)]);
    assert.equal(whole.group.children.filter(o=>o.name==='Dune shoulder').length,1);
    assert.equal(early.group.getObjectByName('Dune shoulder').geometry.attributes.color,undefined);
    const road=[];
    const half=graph.edges.find(e=>e.id===id).width/2;
    for(let s=0;s<length(id);s+=3)road.push(sample(id,s).point);
    let min=Infinity;
    for(let i=0;i<x.length;i+=3)for(const [px,,pz] of road)min=Math.min(min,Math.hypot(px-x[i],pz-x[i+2]));
    assert.ok(min>=half+2.5,'wall vertices stay beyond the drivable edge');
  } finally { chunks.forEach(c=>c.dispose()); }
});

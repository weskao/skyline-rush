import assert from 'node:assert/strict';
import test from 'node:test';
import { CylinderGeometry, Group, TorusGeometry } from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { DUNE_TEMPEST_COURSE } from '../src/courses/dune-tempest.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength,sampleRoute } from '../src/course-route-frame.ts';

test('each Dune rock arch is one opaque draw with the same arch and support vertices',()=>{
 const root=new Group();
 const length=id=>routeLength(graph,id), sample=(id,s)=>sampleRoute(graph,id,s);
 for(const prop of DUNE_TEMPEST_COURSE.landmarks){
  const {id,edgeId,atFraction}=prop, end=length(edgeId), s=atFraction*end;
  const src=graph.edges.find(e=>e.id===edgeId);
  const radius=id==='monumental-stone-ring'?35:Math.max(25,src.width/2+11);
  const c=createDuneTempestVisualChunk(root,edgeId,s-8,s+8,length,sample,'medium');
  const orig=[new TorusGeometry(radius,5,8,32,Math.PI),...[-1,1].map(side=>new CylinderGeometry(4.3,6.8,11,7).translate(side*radius,-1.5,0))];
  try{
   const fixture=c.group.getObjectByName('Dune landmark '+id);
   assert.equal(fixture.children.length,1,id);
   const merged=fixture.children[0];
   assert.equal(merged.material.transparent,false);
   assert.equal(merged.material.flatShading,true);
   const points=orig.flatMap(o=>[...o.attributes.position.array]);
   const faces=[];let n=0;
   for(const o of orig){ faces.push(...Array.from(o.index.array,i=>i+n)); n+=o.attributes.position.count;}
   assert.deepEqual([...merged.geometry.attributes.position.array],points);
   assert.deepEqual([...merged.geometry.index.array],faces);
   assert.deepEqual(merged.geometry.groups,[]);
  }finally{orig.forEach(o=>o.dispose());c.dispose();}
 }
});

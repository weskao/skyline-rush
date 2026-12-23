import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

const length=id=>routeLength(graph,id), sample=(id,s)=>sampleRoute(graph,id,s);
const WINDOW=60;
/** Road corners [left, right] of every drawn row, then the drawn barrier vertices, of one real chunk. */
function drawn(id,from){
  const chunk=createDuneTempestVisualChunk(new Group(),id,from,from+WINDOW,length,sample,'high');
  const at=(mesh,i)=>[0,1,2].map(k=>mesh.geometry.getAttribute('position').getComponent(i,k));
  const road=chunk.group.getObjectByName('Dune road'), shoulder=chunk.group.getObjectByName('Dune shoulder');
  const rows=Array.from({length:WINDOW/1.5+1},(_,r)=>[at(road,r*4+1),at(road,r*4+2)]);
  const uv=road.geometry.getAttribute('uv'), paint=rows.map((_,r)=>[uv.getX(r*4+1),uv.getX(r*4+2)]);
  const walls=[], base=shoulder.geometry.userData.barrierVertexBase??Infinity;
  for(let i=base;i<shoulder.geometry.getAttribute('position').count;i++)walls.push(at(shoulder,i));
  chunk.dispose();
  return {rows,walls,paint};
}
const gap=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));

test('the drawn asphalt tapers into a wider or narrower neighbour instead of ending in a step',()=>{
  const route=graph.groundRoute, width=id=>graph.edges.find(edge=>edge.id===id).width;
  let steps=0;
  for(const [i,id] of route.entries()){
    const next=route[i+1];if(!next)break;
    if(width(id)!==width(next))steps++;
    const end=drawn(id,length(id)-WINDOW), start=drawn(next,0);
    for(const side of [0,1])assert.ok(gap(end.rows.at(-1)[side],start.rows[0][side])<.05,
      `${id} ends ${gap(end.rows.at(-1)[side],start.rows[0][side]).toFixed(2)} m off ${next}`);
    for(const [edge,{rows,walls}] of [[id,end],[next,start]]){
      const across=rows.map(([left,right])=>gap(left,right));
      assert.ok(Math.min(...across)>width(edge)-.01,`${edge} is drawn narrower than it drives`);
      for(let r=1;r<across.length;r++)assert.ok(Math.abs(across[r]-across[r-1])<1.2,`${edge} still steps at row ${r}`);
      // Toe walls stay on the shoulder.
      for(const wall of walls)for(const row of rows)for(const corner of row)
        assert.ok(gap(wall,corner)>1.2,`${edge} asphalt reaches a toe wall`);
    }
  }
  assert.equal(steps,10,'every width change on the main line is covered');
});

test('the lane paint keeps its distance from the road centre through the taper',()=>{
  for(const id of graph.groundRoute){
    const width=graph.edges.find(edge=>edge.id===id).width;
    for(const from of [0,length(id)-WINDOW]){
      const {rows,paint}=drawn(id,from);
      for(const [r,[left,right]] of rows.entries()){
        const across=gap(left,right)/width, [a,b]=paint[r];
        assert.ok(Math.abs(b-a-across)<1e-3 && Math.abs(a+b-1)<1e-3,
          `${id} row ${r}: paint spans ${(b-a).toFixed(3)} road widths on ${across.toFixed(3)} of asphalt`);
      }
    }
  }
});

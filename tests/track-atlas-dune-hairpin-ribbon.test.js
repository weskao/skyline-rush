import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDuneRoadChunk } from '../src/courses/dune-tempest-geometry.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { dunePavementFlare } from '../src/courses/dune-weathered-road.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

const sample=(id,s)=>sampleRoute(graph,id,s);
// Twice the plan area of a-b-c, positive when the face looks up.
const facing=(a,b,c)=>(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);

test('a hairpin tighter than the road half-width draws no upside-down sliver and leaves no hole',()=>{
  let folded=0;
  for(const edge of graph.edges){
    const {positions,roadIndices,shoulderIndices}=buildDuneRoadChunk(sample,edge.id,0,routeLength(graph,edge.id),edge.width,1.5,s=>dunePavementFlare(edge.id,s));
    const plan=i=>[positions[i*3],positions[i*3+2]];
    const drawn=new Set(), up=[];
    for(const index of [roadIndices,shoulderIndices])for(let i=0;i<index.length;i+=3){
      const face=index.slice(i,i+3), corners=face.map(plan);
      assert.ok(facing(...corners)>=0,`${edge.id} row ${Math.floor(face[0]/4)} is drawn upside down`);
      drawn.add(face.join());up.push([Math.floor(face[0]/4),corners]);
    }
    // Every face left out lies under road or shoulder that is still drawn.
    for(let a=0;a<positions.length/3-4;a+=4)for(let lane=a;lane<a+3;lane++){
      for(const face of [[lane,lane+1,lane+4],[lane+1,lane+5,lane+4]]){
        if(drawn.has(face.join()))continue;
        const [p,q,r]=face.map(plan);
        folded++;
        for(const [u,v] of [[.33,.33],[.8,.1],[.1,.8],[.1,.1]]){
          const at=[0,1].map(k=>p[k]+(q[k]-p[k])*u+(r[k]-p[k])*v);
          assert.ok(up.some(([row,[x,y,z]])=>Math.abs(row-a/4)<60&&facing(x,y,at)>=0&&facing(y,z,at)>=0&&facing(z,x,at)>=0),
            `${edge.id} row ${a/4} would open a hole`);
        }
      }
    }
  }
  assert.ok(folded>300,`the Dune hairpins still fold (${folded})`);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

test('the dune crest shoulder near 6 km uses an absolute narrow bank mask and one opaque material',()=>{
  const sand=createDuneTerrain();
  try {
    const tiles=sand.group.children;
    const maskName='duneCrestShale';
    const marked=tiles.filter(o=>o.geometry.attributes[maskName]?.array.some(x=>x>0));
    assert.ok(marked.length>=3 && marked.length<=30, 'limited to the left crest before and after 6 km');
    assert.equal(new Set(tiles.filter(o=>!marked.includes(o)).map(o=>o.geometry.attributes[maskName])).size,1);
    assert.equal(new Set(tiles.map(o=>o.material)).size,1);
    assert.equal(tiles.length,205,'keep the same streamed terrain draws');
    const mat=marked[0].material, shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
    mat.onBeforeCompile(shader);
    assert.ok(!mat.transparent && mat.depthWrite && mat.map===null);
    assert.match(shader.vertexShader,/vDuneCrestShale=duneCrestShale/);
    assert.match(shader.fragmentShader,/fwidth\(shalePhase\)/);
    assert.doesNotMatch(shader.fragmentShader,/texture\(|\bdiscard\s*;/);
    sand.update(0,0,'low');assert.equal(shader.uniforms.atlasDuneCrest.value,0);
    sand.update(0,0,'medium');assert.ok(shader.uniforms.atlasDuneCrest.value>0);
    const paths=graph.edges.flatMap(edge=>{
      const length=routeLength(graph,edge.id),count=Math.ceil(length/8);
      return Array.from({length:count+1},(_,i)=>({p:sampleRoute(graph,edge.id,length*i/count).point,r:edge.width/2}));
    });
    const values=new Map();
    for(const t of tiles){
      const p=t.geometry.attributes.position, m=t.geometry.attributes[maskName];
      assert.equal(m.count,p.count);
      assert.ok(m.normalized&&m.array instanceof Uint8Array);
      for(let i=0;i<m.count;i++){
        const x=p.getX(i)+t.position.x,z=p.getZ(i)+t.position.z,v=m.array[i];
        const key=x+','+z;
        if(values.has(key))assert.equal(v,values.get(key),'do not break material at a tile seam');
        else values.set(key,v);
        if(v>0)assert.ok(paths.every(({p:[rx,,rz],r})=>Math.hypot(rx-x,rz-z)>r+12));
      }
    }
  } finally { sand.dispose(); }
});

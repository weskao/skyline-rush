import test from 'node:test';
import assert from 'node:assert/strict';
import {createVolcanicCrownChunk,VOLCANIC_CHUNK_METERS} from '../src/courses/volcanic-crown-scene.ts';
import {sampleVolcanicRoute,volcanicEdgeLength,VOLCANIC_CROWN_EDGES} from '../src/courses/volcanic-crown.ts';

test('reflected descent kerbs are mounted on both shoulders but only on the outside of real turns',()=>{
  const id='ground-8', width=VOLCANIC_CROWN_EDGES.find(x=>x.id===id).width;
  const length=volcanicEdgeLength(id);
  const total={left:0,right:0};
  const frames=Array.from({length:Math.floor(length/4)+1},(_,i)=>sampleVolcanicRoute(id,i*4));
  for(let i=0;i*VOLCANIC_CHUNK_METERS<length;i++){
    const chunk=createVolcanicCrownChunk(id,i,'medium');
    try{
      for(const side of ['left','right']){
        const mesh=chunk.group.getObjectByName(side+'-terrain'), g=mesh.geometry;
        const starts=g.userData.descentKerbStations;
        if(!starts?.length){
          assert.equal(Boolean(g.attributes.color),g.userData.descentWallStart!==undefined);
          continue;
        }
        assert.ok(g.attributes.color);
        assert.ok(starts.length<=15);
        total[side]+=starts.length;
        for(const s of starts){
          const a=sampleVolcanicRoute(id,s-22), b=sampleVolcanicRoute(id,s+22), c=sampleVolcanicRoute(id,s);
          const bend=(b.forward[0]-a.forward[0])*c.right[0]+(b.forward[2]-a.forward[2])*c.right[2];
          assert.ok((side==='left'?-1:1)*bend<-.07);
        }
        for(let k=g.userData.descentKerbStart;k<g.attributes.position.count;k++){
          const p=g.attributes.position, x=p.getX(k), z=p.getZ(k);
          const local=frames.reduce((a,b)=>Math.hypot(x-b.point[0],z-b.point[2])<Math.hypot(x-a.point[0],z-a.point[2])?b:a);
          assert.ok(Math.hypot(x-local.point[0],z-local.point[2])>width/2+2);
          assert.ok(p.getY(k)<local.point[1]+1.9);
        }
      }
      assert.equal(chunk.group.children.filter(x=>x.name.endsWith('-terrain')).length,2);
    }finally{chunk.dispose();}
  }
  assert.ok(total.left>5 && total.right>5);
});

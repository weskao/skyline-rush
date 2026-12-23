import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createVolcanicCrownChunk,VOLCANIC_CHUNK_METERS } from '../src/courses/volcanic-crown-scene.ts';
import { VOLCANIC_CROWN_EDGES,volcanicEdgeLength,sampleVolcanicRoute } from '../src/courses/volcanic-crown.ts';

function rises(a,b){
  const result=[];
  for(const [edge,index] of [[a,Math.ceil(volcanicEdgeLength(a)/VOLCANIC_CHUNK_METERS)-1],[b,0]]){
    const chunk=createVolcanicCrownChunk(edge,index,'high');
    const lava=chunk.group.getObjectByName('lava-river'),pos=lava.geometry.attributes.position,uv=lava.geometry.attributes.uv;
    const row=edge===a?pos.count-2:0;
    result.push({chunk,lava,row,pos,uv,vertices:[0,1].map(i=>new Vector3().fromBufferAttribute(pos,row+i))});
  }
  return result;
}
test('the two lava joins in the overflow sector share both banks while preserving width, level and phase',()=>{
  for(const [before,after] of [['ground-5','ground-6'],['ground-6','ground-7']]){
    const [a,b]=rises(before,after);
    try{
      for(let i=0;i<2;i++)assert.ok(a.vertices[i].distanceTo(b.vertices[i])<.001, `${before}/${after} bank ${i} gap ${a.vertices[i].distanceTo(b.vertices[i])}`);
      assert.ok(Math.abs(a.vertices[0].distanceTo(a.vertices[1])-22)<.001,'preserve natural channel width');
      assert.ok(Math.abs(a.uv.getY(a.row)+a.lava.material.uniforms.uDistanceOrigin.value-b.uv.getY(0)-b.lava.material.uniforms.uDistanceOrigin.value)<.00001,'preserve continuous High flow phase');
      for(const {lava,pos,chunk} of [a,b]){
        const road=chunk.group.getObjectByName('physical-road').geometry.attributes.uv; // edge vertices; joins also have centre ones
        assert.equal(pos.count,Array.from({length:road.count},(_,i)=>road.getX(i)).filter(u=>u===0||u===1).length);
        assert.equal(lava.material.transparent,false);
      }
    }finally{a.chunk.dispose();b.chunk.dispose();}
  }
});
test('legacy joins outside the overflow sector and the original endpoints away from a join stay untouched',()=>{
  const [a,b]=rises('ground-1','ground-2');
  try{assert.ok(a.vertices.every((x,i)=>Math.abs(x.distanceTo(b.vertices[i])-3)<.001));}
  finally{a.chunk.dispose();b.chunk.dispose();}
  const edge='ground-6',at=3,source=createVolcanicCrownChunk(edge,at,'low');
  try{
    const g=source.group.getObjectByName('lava-river').geometry,
      f=sampleVolcanicRoute(edge,at*VOLCANIC_CHUNK_METERS),w=VOLCANIC_CROWN_EDGES.find(item=>item.id===edge).width/2;
    const expected=new Vector3(...f.point).addScaledVector(new Vector3(...f.right),w+36).addScaledVector(new Vector3(...f.up),-18);
    assert.ok(new Vector3().fromBufferAttribute(g.attributes.position,0).distanceTo(expected)<.001);
  }finally{source.dispose();}
});

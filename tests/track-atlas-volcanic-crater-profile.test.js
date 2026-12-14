import assert from 'node:assert/strict';
import test from 'node:test';
import {createVolcanicCrownChunk,VOLCANIC_CHUNK_METERS} from '../src/courses/volcanic-crown-scene.ts';
import {volcanicEdgeLength} from '../src/courses/volcanic-crown.ts';

test('the caldera keeps its footprint and topology but has a layered asymmetric wall at medium and high',()=>{
  const id='ground-4',index=Math.floor(volcanicEdgeLength(id)*.75/VOLCANIC_CHUNK_METERS);
  const low=createVolcanicCrownChunk(id,index,'low');
  const mid=createVolcanicCrownChunk(id,index,'medium');
  const high=createVolcanicCrownChunk(id,index,'high');
  try {
    const [a,b,c]=[low,mid,high].map(s=>s.group.getObjectByName('volcano-crater'));
    const n=a.geometry.parameters.profile?.length??a.geometry.parameters.points.length;
    const A=a.geometry.attributes.position,C=c.geometry.attributes.position;
    assert.equal(A.count,C.count);
    assert.deepEqual(a.position,c.position);
    assert.deepEqual(a.geometry.index.array,c.geometry.index.array);
    assert.deepEqual(b.geometry.attributes.position.array,C.array);
    assert.equal(a.geometry.hasAttribute('color'),false);
    assert.ok(c.material.vertexColors);
    const colors=c.geometry.getAttribute('color');
    assert.equal(colors.count,C.count);
    const base=[],rim=[];
    for(let i=0;i<C.count;i++){
      const r=Math.hypot(C.getX(i),C.getZ(i)), old=Math.hypot(A.getX(i),A.getZ(i));
      assert.ok(r<=old+.00003);
      if(i%n===0)base.push(C.getY(i));
      if(i%n===3)rim.push(C.getY(i));
      if(i<n){
        const seam=C.count-n+i;
        assert.ok(Math.abs(C.getX(i)-C.getX(seam))<.00005);
        assert.ok(Math.abs(C.getY(i)-C.getY(seam))<.00005);
        assert.ok(Math.abs(C.getZ(i)-C.getZ(seam))<.00005);
        assert.deepEqual([colors.getX(i),colors.getY(i),colors.getZ(i)],
          [colors.getX(seam),colors.getY(seam),colors.getZ(seam)]);
      }
    }
    assert.equal(Math.max(...base),0);
    assert.equal(Math.min(...base),0);
    assert.ok(Math.max(...rim)-Math.min(...rim)>=22);
    assert.ok(Math.max(...rim)<=Math.max(...A.array.filter((_,i)=>i%3===1)));
  }finally{for(const chunk of [low,mid,high])chunk.dispose();}
});

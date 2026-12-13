import assert from 'node:assert/strict';
import test from 'node:test';
import { createSceneryKit } from '../src/world-tour-scenery.js';

const col=(geo,row,ring)=>{
  const a=geo.getAttribute('color'),i=row*4+ring;
  return [a.getX(i),a.getY(i),a.getZ(i)];
};
test('Alpine adds cold snow in recessed left chute folds without painting the shoulder or touching the geometry',()=>{
  const kit=createSceneryKit();
  const all=[];
  const get=(chunk,low=false,finite=true)=>{
    const g=kit.terrain('alpine',chunk,low,!finite);all.push(g);return g.children.map(m=>m.geometry);
  };
  try{
    const [now,r]=get(53),[plain,r0]=get(53,false,false),[low]=get(53,true),[low0]=get(53,true,false);
    assert.deepEqual(now.attributes.position.array,plain.attributes.position.array);
    assert.deepEqual(now.index.array,plain.index.array);
    assert.deepEqual(r.attributes.color.array,r0.attributes.color.array);
    assert.deepEqual(low.attributes.color.array,low0.attributes.color.array);
    let visibleFolds=0;
    for(let i=0;i<11;i++) {
      assert.deepEqual(col(now,i,0),col(plain,i,0));
      assert.deepEqual(col(now,i,3),col(plain,i,3));
      if(col(now,i,2)[2]>col(plain,i,2)[2]+.25)visibleFolds++;
    }
    assert.ok(visibleFolds>=5,'the central windward folds should get new visible snow');
    assert.deepEqual(col(now,10,2),col(get(54)[0],0,2),'snow color must continue through the chunk edge');
    for(const chunk of [49,61]) {
      assert.deepEqual(get(chunk)[0].attributes.color.array,get(chunk,false,false)[0].attributes.color.array);
    }
  } finally {for(const g of all)for(const m of g.children)m.geometry.dispose();kit.dispose();}
});

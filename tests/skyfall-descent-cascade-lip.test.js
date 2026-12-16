import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { addSkyfallCascades } from '../src/courses/skyfall-cascades.ts';
test('only the detailed descent cascade seats its first two rows on the real host lip',()=>{
  const low=new Group(), detailed=new Group();
  addSkyfallCascades(low,false);addSkyfallCascades(detailed,true);
  const falls=root=>root.children.filter(m=>m.name==='Skyfall hanging waterfall');
  const a=falls(low),b=falls(detailed);
  assert.equal(a.length,3);assert.equal(b.length,5);
  const witness=[0,1,2,3,14,15,16,17,28,29,30,31];
  const expected=[-9.972617,-9.149946,-8.487597,-7.971018,-9.358986,-8.178926,-8.116059,-6.865904,-8.387965,-7.565294,-7.215421,-6.343884].map(Math.fround);
  try{
    for(let i=0;i<a.length;i++){
      const stock=a[i].geometry,after=b[i].geometry;
      assert.deepEqual(stock.attributes.uv.array,after.attributes.uv.array);
      assert.deepEqual(stock.index.array,after.index.array);
      const old=stock.attributes.position.array,present=after.attributes.position.array;
      const changes=[];
      for(let j=0;j<old.length;j++)if(old[j]!==present[j])changes.push(j);
      assert.deepEqual(changes,i===2?witness.map(j=>j*3+2):[]);
      if(i===2)assert.deepEqual(witness.map(j=>present[j*3+2]),expected);
    }
  }finally{for(const root of [low,detailed])for(const o of root.children)o.geometry?.dispose();}
});

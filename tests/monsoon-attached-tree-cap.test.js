import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4 } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

const batches=chunk=>chunk.group.children.filter(m=>m.name==='monsoon-mixed-rainforest-canopy');
const bounds=(mesh,index)=>{
  const matrix=new Matrix4();
  mesh.getMatrixAt(index,matrix);
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
};

test('both live canopy LODs keep the lighter top lobes attached to drooping entry and ridge trees',()=>{
  for(const from of [480,960,1200,11040,12240]){
    const chunk=createMonsoonRuinsChunk({from,to:from+240,quality:'high'});
    try {
      for(const distant of [false,true]){
        chunk.update(4,true,'high',distant);
        const [,canopy,top]=batches(chunk);
        assert.equal(canopy.count,top.count);
        for(let i=0;i<top.count;i++){
          const crown=bounds(top,i), leaves=bounds(canopy,i);
          assert.ok(crown.min.y<=leaves.max.y+.02,
            `tree ${from}:${i}, distant=${distant} has detached green cap of ${(crown.min.y-leaves.max.y).toFixed(3)} m`);
        }
      }
    }finally{chunk.dispose();}
  }
});

test('returning to Low keeps the original poses, materials, count and sets no redundant matrix uploads',()=>{
  const base={from:960,to:1200};
  const high=createMonsoonRuinsChunk({...base,quality:'high'});
  const low=createMonsoonRuinsChunk({...base,quality:'low'});
  try {
    const main=batches(high), current=batches(low);
    high.update(1,true,'low');
    const one=new Matrix4(),two=new Matrix4();
    for(let n=0;n<3;n++){
      assert.equal(main[n].count,current[n].count);
      assert.equal(main[n].geometry,current[n].geometry);
      assert.equal(main[n].material,current[n].material);
      for(let i=0;i<current[n].count;i++){
        main[n].getMatrixAt(i,one);current[n].getMatrixAt(i,two);
        assert.deepEqual(one.elements,two.elements);
      }
    }
    high.update(2,false,'medium');
    const versions=main.map(m=>m.instanceMatrix.version);
    high.update(4,false,'high'); // density increases but the retained transform is the same
    assert.deepEqual(main.map(m=>m.instanceMatrix.version),versions);
  }finally{high.dispose();low.dispose();}
});

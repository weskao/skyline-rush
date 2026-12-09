import test from 'node:test';
import assert from 'node:assert/strict';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonTempleClearing } from '../src/courses/monsoon-temple-clearing.ts';
import { Matrix4, Vector3 } from 'three';

test('the Monsoon guardian approach opens a low courtyard only on the temple side',()=>{
  assert.equal(monsoonTempleClearing(5220,-105),1);
  assert.equal(monsoonTempleClearing(5220,105),0);
  assert.equal(monsoonTempleClearing(5220,-10),0);
  assert.equal(monsoonTempleClearing(5800,-105),0);
  assert.ok(monsoonTempleClearing(5050,-105)>0 && monsoonTempleClearing(5050,-105)<1);
  const court=createMonsoonRuinsChunk({from:5170,to:5410,quality:'medium'});
  const forest=createMonsoonRuinsChunk({from:4200,to:4440,quality:'medium'});
  try {
    const a=court.group.getObjectByName('monsoon-mixed-rainforest-canopy');
    const b=forest.group.getObjectByName('monsoon-mixed-rainforest-canopy');
    assert.equal(a.count,b.count,'keep the exact existing draw and instance budgets');
    const matrix=new Matrix4(),height=new Vector3();
    let lowTrees=0;
    for(let i=0;i<a.count;i++){
      a.getMatrixAt(i,matrix);height.setFromMatrixScale(matrix);
      if(height.y<5)lowTrees++;
      b.getMatrixAt(i,matrix);height.setFromMatrixScale(matrix);
      assert.ok(height.y>=12);
    }
    assert.ok(lowTrees>4);
  } finally {court.dispose();forest.dispose();}
});

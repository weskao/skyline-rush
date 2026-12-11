import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('detailed Alpine huts use one closed ridge roof within the pre-existing collision envelope',()=>{
  const kit=createSceneryKit();
  try {
    const legacy=kit.build('alpine','maintenance-hut',1,false);
    const a=kit.build('alpine','maintenance-hut',1,true);
    const b=kit.build('alpine','maintenance-hut',1,true);
    const roof=a.getObjectByName('Alpine maintenance gable');
    assert.ok(roof?.isMesh);
    assert.equal(roof.geometry,b.getObjectByName(roof.name).geometry);
    assert.equal(legacy.getObjectByName(roof.name),undefined);
    const priorRoof=legacy.children[2];
    assert.equal(a.children.indexOf(roof),legacy.children.indexOf(priorRoof));
    const original=new Box3().setFromObject(priorRoof);
    const bounds=new Box3().setFromObject(roof);
    assert.ok(original.containsBox(bounds),'new visual roof stays within the old prop volume');
    assert.equal(bounds.max.y,original.max.y);
    const pos=roof.geometry.getAttribute('position');
    assert.equal(pos.count/3,8,'gable cap has no extra tessellation');
    const verts=Array.from({length:pos.count},(_,i)=>new Vector3().fromBufferAttribute(pos,i));
    const tips=verts.filter(v=>v.y===1);
    assert.deepEqual([...new Set(tips.map(v=>v.z))].sort(),[-.5,.5]);
    assert.ok(tips.every(v=>v.x===0));
    assert.ok(!roof.material.transparent && !roof.material.map);
  }finally{kit.dispose();}
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { createMonsoonRuinsRaceScene } from '../src/monsoon-ruins-race-scene.ts';

const trees=node=>node.children.filter(o=>o.name==='monsoon-mixed-rainforest-canopy');

test('distant Monsoon leaf crowns reuse one lower-poly geometry on original instances and release it once',()=>{
  const a=createMonsoonRuinsChunk({from:0,to:240,quality:'medium'});
  const b=createMonsoonRuinsChunk({from:240,to:480,quality:'medium'});
  let disposed=0;
  try{
    const one=trees(a.group),two=trees(b.group), leaves=one[1], close=leaves.geometry;
    const version=leaves.instanceMatrix.version, tint=leaves.instanceColor.version, material=leaves.material, count=leaves.count;
    const trunk=one[0].geometry, crown=one[2].geometry;
    a.update(2,false,'medium',true);b.update(2,false,'medium',true);
    const far=leaves.geometry, bounds=leaves.boundingSphere;
    assert.ok(bounds&&bounds.radius>0,'far-first mesh retains conservative bounds computed from the detailed geometry');
    assert.ok(far!==close,'distance selects a simpler leaf shell');
    assert.equal(two[1].geometry,far);
    assert.ok(far.attributes.position.count*3<close.attributes.position.count);
    assert.equal(leaves.material,material);
    assert.equal(leaves.instanceMatrix.version,version);
    assert.equal(leaves.instanceColor.version,tint);
    assert.equal(leaves.count,count);
    a.update(3,false,'low',true);assert.equal(leaves.geometry,close);
    assert.equal(one[0].geometry,trunk);assert.equal(one[2].geometry,crown);
    a.update(3,false,'high',false);assert.equal(leaves.geometry,close);assert.equal(leaves.boundingSphere,bounds);
    far.addEventListener('dispose',()=>disposed++);
    a.dispose();assert.equal(disposed,0);
    b.dispose();assert.equal(disposed,1);
  }finally{a.dispose();b.dispose();}
});

test('the actual Monsoon race keeps detailed foreground trees while simplifying some visible far chunks',()=>{
  const race=createMonsoonRuinsRaceScene(new Scene());
  try{
    race.update(0,2,false,'high');
    const sizes=race.group.children.filter(n=>n.visible&&trees(n).length===3)
      .map(n=>trees(n)[1].geometry.attributes.position.count);
    assert.ok(sizes.includes(240)&&sizes.includes(60),'both distance tiers are visible in the same frame');
    race.update(0,2,false,'low');
    assert.ok(race.group.children.filter(n=>n.visible&&trees(n).length===3)
      .every(n=>trees(n)[1].geometry.attributes.position.count===240));
  }finally{race.dispose();}
});

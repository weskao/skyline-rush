import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {sceneryPlan,createSceneryKit,isSolidProp} from '../src/world-tour-scenery.js';
import {roadObstacles,detailPlan} from '../src/world-tour-scene.js';

test('the Taipei market adds low, linked lantern stalls to existing non-solid roadside slots',()=>{
  const kit=createSceneryKit();
  try{
    const frames=Array.from({length:13},(_,n)=>44+n);
    const slots=frames.flatMap(index=>sceneryPlan('taipei',index).filter(x=>x.kind==='market-stall'));
    assert.ok(slots.length>=8&&slots.length<=20);
    assert.ok(slots.some(x=>x.side<0) && slots.some(x=>x.side>0));
    assert.ok(slots.every(x=>x.distance>=5330&&x.distance<6580&&x.slot<=1&&!isSolidProp(x)));
    assert.equal(frames.flatMap(index=>detailPlan('taipei',index,'low')).filter(x=>x.kind==='market-stall').length,slots.length);
    assert.equal(roadObstacles('taipei').length,41);
    const a=kit.build('taipei','market-stall'), b=kit.build('taipei','market-stall');
    assert.ok(a.children.length===1&&b.children.length===1);
    assert.equal(a.children[0].geometry,b.children[0].geometry);
    assert.equal(a.children[0].material,b.children[0].material);
    assert.ok(a.children[0].geometry.attributes.color.count>100);
    assert.ok(a.children[0].material.depthWrite&&!a.children[0].material.transparent);
    const size=new Box3().setFromObject(a);
    assert.ok(size.min.y>=-.01&&size.max.y<7);
    assert.ok(size.max.x-size.min.x<12);
  }finally{kit.dispose();}
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sceneryPlan} from '../src/world-tour-scenery.js';
import {solidParts} from '../src/world-tour-solid-parts.js';
import {filterTourDetailPlan} from '../src/world-tour-detail-plan.js';
import {useCoastalVerge} from '../src/world-tour-landmark-frontage.js';

const near = sceneryPlan('coastal',53,false,true);
const far = sceneryPlan('coastal',54,false,true);
const hut = near.find(i=>i.kind==='beach-hut'&&i.slot===0);
const outsideHut = far.find(i=>i.kind==='beach-hut'&&i.slot===2);
const gate=(id,items,tier,finite)=>filterTourDetailPlan(id,items,tier,finite,solidParts);

test('finite Coastal Horizon detail tiers omit only the non-solid slipway crest hut',()=>{
  assert.ok(hut && outsideHut);
  assert.equal(hut.side,-1);
  assert.equal(hut.offset,41);
  assert.equal(outsideHut.side,1);
  assert.deepEqual(solidParts('coastal',hut),[]);
  assert.ok(hut.distance>6381.4&&hut.distance<6381.6);
  for(const tier of ['high','medium']){
    const result=gate('coastal',[hut,outsideHut],tier,true);
    assert.deepEqual(result,[outsideHut]);
  }
});

test('slipway crest cleanup keeps Low, Endless, physical props and neighboring plans',()=>{
  const different=[
    {...hut,side:1},{...hut,offset:40.5},{...hut,slot:1},{...hut,distance:6381.7}
  ];
  assert.deepEqual(gate('coastal',[hut],'low',true),[hut]);
  assert.deepEqual(gate('coastal',[hut],'high',false),[hut]);
  assert.deepEqual(gate('alpine',[hut],'high',true),[hut]);
  assert.deepEqual(useCoastalVerge([hut],()=>true),[hut]);
  assert.deepEqual(useCoastalVerge(different,()=>false),different);
});

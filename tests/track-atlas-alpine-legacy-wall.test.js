import assert from 'node:assert/strict';
import test from 'node:test';
import {detailPlan,landmarkSafePlan,roadObstacles} from '../src/world-tour-scene.js';
import {isSolidProp} from '../src/world-tour-scenery.js';

test('Finite Alpine retaining walls replace redundant decorative blocks, without changing obstacles or Endless',()=>{
  const windows=[[190,620],[865,1440],[1640,2030],[2185,2695],[2870,3050]];
  const isRedundant=i=>i.kind==='stone-wall'&&!isSolidProp(i)&&windows.some(([a,b])=>i.distance>=a&&i.distance<b);
  const isChuteDebris=i=>['rock-cut','rail-track'].includes(i.kind)&&i.distance>=5800&&i.distance<7880&&!isSolidProp(i);
  const graniteSlots=new Set([[1059,-1],[1008,1],[1182,1],[1219,1],[1251,1],[1296,1],[1344,-1],[1388,1],[8623,-1],[8691,-1],[9976,-1],[10027,-1]].map(([metres,side])=>metres+':'+side));
  const isGranite=i=>i.kind==='maintenance-hut'&&!isSolidProp(i)&&graniteSlots.has(Math.round(i.distance)+':'+i.side);
  const finiteBase=plan=>plan.filter(i=>!isRedundant(i)&&!isChuteDebris(i));
  const finiteDetail=plan=>finiteBase(plan).map(i=>isGranite(i)?{...i,kind:'rock-cut'}:i);
  let removed=0, replaced=0;
  for(let chunk=0;chunk<84;chunk++){
    const original=landmarkSafePlan('alpine',chunk,false,false);
    const redundant=original.filter(isRedundant);
    removed+=redundant.length;
    replaced+=original.filter(isGranite).length;
    assert.deepEqual(detailPlan('alpine',chunk,'high',false),finiteDetail(original));
    assert.deepEqual(detailPlan('alpine',chunk,'low',false),finiteBase(detailPlan('alpine',chunk,'low',false,false)));
    assert.deepEqual(detailPlan('alpine',chunk,'high',true),landmarkSafePlan('alpine',chunk,false,true));
    assert.deepEqual(detailPlan('alpine',chunk,'high',true,true),finiteDetail(landmarkSafePlan('alpine',chunk,false,true)));
  }
  assert.ok(removed>=12,'cover several repeated shapes on the approach');
  assert.equal(replaced,11,'eleven pre-finish replacements keep their original slots; the runoff site is tested separately');
  assert.equal(roadObstacles('alpine').length,0);
});

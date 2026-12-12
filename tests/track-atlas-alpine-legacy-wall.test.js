import assert from 'node:assert/strict';
import test from 'node:test';
import {detailPlan,landmarkSafePlan,roadObstacles} from '../src/world-tour-scene.js';
import {isSolidProp} from '../src/world-tour-scenery.js';

test('Finite Alpine retaining walls replace redundant decorative blocks, without changing obstacles or Endless',()=>{
  const windows=[[190,620],[865,1440],[1640,2030],[2185,2695],[2870,3050]];
  const isRedundant=i=>i.kind==='stone-wall'&&!isSolidProp(i)&&windows.some(([a,b])=>i.distance>=a&&i.distance<b);
  const isChuteDebris=i=>['rock-cut','rail-track'].includes(i.kind)&&i.distance>=5800&&i.distance<7880&&!isSolidProp(i);
  let removed=0;
  for(let chunk=0;chunk<84;chunk++){
    const original=landmarkSafePlan('alpine',chunk,false,false);
    const redundant=original.filter(isRedundant);
    removed+=redundant.length;
    assert.deepEqual(detailPlan('alpine',chunk,'high',false),original.filter(i=>!isRedundant(i)&&!isChuteDebris(i)));
    assert.deepEqual(detailPlan('alpine',chunk,'high',true),landmarkSafePlan('alpine',chunk,false,true));
    assert.deepEqual(detailPlan('alpine',chunk,'high',true,true),landmarkSafePlan('alpine',chunk,false,true).filter(i=>!isRedundant(i)&&!isChuteDebris(i)));
    assert.ok(detailPlan('alpine',chunk,'low',false).every(i=>!isRedundant(i)));
  }
  assert.ok(removed>=12,'cover several repeated shapes on the approach');
  assert.equal(roadObstacles('alpine').length,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {detailPlan,landmarkSafePlan,roadObstacles} from '../src/world-tour-scene.js';
import {createSceneryKit,isSolidProp} from '../src/world-tour-scenery.js';

test('the temple approach extends both warm stall rows without moving non-market properties',()=>{
  const newFrontage=new Map([[5021,1],[5118,1],[5136,-1],[5233,1],[5349,-1],[5495,1],[5506,-1]]);
  const observed=new Map(), medium=new Set(), kit=createSceneryKit();
  try{
    for(let chunk=38;chunk<=51;chunk++){
      const ordinary=landmarkSafePlan('taipei',chunk), stock=detailPlan('taipei',chunk,'high',false,false);
      assert.deepEqual(ordinary,stock);
      const high=detailPlan('taipei',chunk,'high',false,true);
      assert.equal(high.length,ordinary.length,'reuse the existing world slot instead of adding another draw');
      for(const [index,item] of high.entries()){
        const src=ordinary[index], station=Math.round(src.distance);
        if(!['shop','arcade'].includes(src.kind)||newFrontage.get(station)!==src.side)continue;
        observed.set(station,src.side);
        assert.equal(item.kind,'market-stall');
        assert.deepEqual(item,{...src,kind:'market-stall'});
        assert.ok(!isSolidProp(src)&&!isSolidProp(item),'no change to the solid set');
        assert.ok(kit.build('taipei',item.kind,item.size).children.length===1);
      }
      for(const item of detailPlan('taipei',chunk,'medium',false,true)){
        const station=Math.round(item.distance);
        if(newFrontage.get(station)===item.side&&item.kind==='market-stall')medium.add(station);
      }
      assert.deepEqual(detailPlan('taipei',chunk,'low',false,true),detailPlan('taipei',chunk,'low',false,false));
    }
    assert.deepEqual(observed,newFrontage);
    assert.deepEqual(medium,new Set([5118,5233,5349]));
    assert.equal(roadObstacles('taipei').some(o=>o.kind==='market-stall'),false);
  }finally{kit.dispose();}
});


test('replace the cool bus shelters and sparse shop gaps at the wet market entrance with amber awnings',()=>{
  const infill = new Map([[5176,[-1,'bus-stop']],[5293,[1,'bus-stop']],[5357,[1,'arcade']],[5384,[-1,'shop']]]);
  const highRows = new Set(), middleRows = new Set();
  for(let chunk=43;chunk<=44;chunk++){
    const original=landmarkSafePlan('taipei',chunk);
    for(const tier of ['high','medium','low']){
      const plan=detailPlan('taipei',chunk,tier,false,true);
      const plain=detailPlan('taipei',chunk,tier,false,false);
      assert.equal(plan.length,plain.length);
      for(const slot of original){
        const station=Math.round(slot.distance);
        const rule=infill.get(station);
        if(!rule || rule[0]!==slot.side)continue;
        assert.equal(slot.kind,rule[1]);
        assert.equal(isSolidProp(slot),false);
        const fitted=plan.find(x=>x.slot===slot.slot&&x.side===slot.side&&x.distance===slot.distance);
        if(tier==='low'){
          assert.deepEqual(fitted,plain.find(x=>x.distance===slot.distance&&x.side===slot.side));
          continue;
        }
        if(!fitted)continue;
        assert.deepEqual(fitted,{...slot,kind:'market-stall'});
        assert.equal(isSolidProp(fitted),false);
        (tier==='high'?highRows:middleRows).add(station);
      }
    }
  }
  assert.deepEqual(highRows,new Set(infill.keys()));
  assert.deepEqual(middleRows,new Set([5176,5293,5357]));
});

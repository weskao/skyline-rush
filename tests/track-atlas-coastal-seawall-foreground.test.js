import test from 'node:test';
import assert from 'node:assert/strict';
import {detailPlan,roadObstacles} from '../src/world-tour-scene.js';
import {detailSetPlan} from '../src/world-tour-details.js';
import {isSolidProp} from '../src/world-tour-scenery.js';

test('Coastal seawall leaves buoys and decking on the water side, not inside the rock slope',()=>{
  const removed={buoy:0,pier:0};
  for(let chunk=37;chunk<=56;chunk++){
    const inland=item=>item.side===-1&&item.distance>=4700&&item.distance<6650
      &&['buoy','pier'].includes(item.kind)&&!isSolidProp(item);
    // Keep the earlier headland and later bay omissions that are not part of this review.
    const other=item=>item.side===-1&&item.kind==='pier'&&item.distance>=2900&&item.distance<4700&&!isSolidProp(item)
      || item.distance>=6650&&(item.kind==='palm'||item.side===-1&&item.kind==='pier')&&!isSolidProp(item);
    for(const quality of ['medium','high']){
      const original=detailPlan('coastal',chunk,quality,true,false);
      const finite=detailPlan('coastal',chunk,quality,true,true);
      // The slipway review cleared only this measured hut, not a row of shoreline scenery.
      const clearedCrest=item=>item.side===-1&&item.kind==='beach-hut'&&item.slot===0
        &&item.offset===41&&Math.round(item.distance)===6381&&!isSolidProp(item);
      assert.deepEqual(finite,original.filter(item=>!inland(item)&&!other(item)&&!clearedCrest(item)));
      if(quality==='high')for(const item of original.filter(inland))removed[item.kind]++;
    }
    assert.deepEqual(detailPlan('coastal',chunk,'low',true,true),detailPlan('coastal',chunk,'low',true,false));
  }
  assert.deepEqual(removed,{buoy:14,pier:11});
  assert.deepEqual(roadObstacles('coastal'),[]);
});

test('drop only seawall billboards while keeping breakers, ships, and spectators',()=>{
  const omitted=[];
  for(let chunk=38;chunk<=55;chunk++){
    const finite=detailSetPlan('coastal',chunk,'high',null,true,true);
    const former=detailSetPlan('coastal',chunk,'high',null,true,false);
    // The two fixed seawall breakers and ramp wash were already replaced by the finite look.
    const special=[39,52,54].includes(chunk);
    const allowed=item=>(!special||item.side!==1)&&!(item.kind==='billboard'&&item.distance>=4900&&item.distance<6450);
    assert.deepEqual(finite.filter(x=>!special||x.side!==1),former.filter(allowed));
    if(special)assert.equal(finite.find(x=>x.side===1)?.kind,'sea-spray');
    omitted.push(...former.filter(x=>!allowed(x)&&(!special||x.side!==1)).map(x=>Math.round(x.distance)));
    assert.deepEqual(detailSetPlan('coastal',chunk,'low',null,true,true),[]);
    const mid=detailSetPlan('coastal',chunk,'medium',null,true,true);
    const midFormer=detailSetPlan('coastal',chunk,'medium',null,true,false);
    assert.deepEqual(mid.filter(x=>!special||x.side!==1),midFormer.filter(allowed));
  }
  assert.deepEqual(omitted,[5089,5107,5229,5344,5357,5465,5574,5683,5814,6078,6293,6422,6437]);
});

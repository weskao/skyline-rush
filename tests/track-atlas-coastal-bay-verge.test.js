import test from 'node:test';
import assert from 'node:assert/strict';
import { detailPlan, landmarkSafePlan, roadObstacles } from '../src/world-tour-scene.js';
import { isSolidProp, SCENERY_CHUNK_METRES } from '../src/world-tour-scenery.js';

test('Sheltered Bay exposes temperate dunes by omitting only decorative palms and mislocated inland piers',()=>{
  const removed={palm:0,pier:0};
  const omit=item=>item.distance>=6650&&item.distance<10520&&!isSolidProp(item)&&
    (item.kind==='palm'||item.kind==='pier'&&item.side===-1);
  for(let chunk=54;chunk<=88;chunk++){
    const original=landmarkSafePlan('coastal',chunk,false,true);
    const bay=item=>item.distance>=6650;
    const kept=original.filter(bay).filter(item=>!omit(item));
    for(const item of original.filter(omit))removed[item.kind]++;
    assert.deepEqual(detailPlan('coastal',chunk,'high',true,true).filter(bay),kept,`high at ${chunk*SCENERY_CHUNK_METRES}`);
    assert.deepEqual(detailPlan('coastal',chunk,'medium',true,true).filter(bay),
      detailPlan('coastal',chunk,'medium',true,false).filter(bay).filter(item=>!omit(item)));
    assert.deepEqual(detailPlan('coastal',chunk,'high',true,false),original);
    assert.deepEqual(detailPlan('coastal',chunk,'low',true,true),detailPlan('coastal',chunk,'low',true,false));
  }
  assert.ok(removed.palm>=10&&removed.pier>=5,JSON.stringify(removed));
  assert.deepEqual(roadObstacles('coastal'),[]);
});

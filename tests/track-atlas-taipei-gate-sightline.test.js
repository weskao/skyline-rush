import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detailSetPlan } from '../src/world-tour-details.js';
import { blocksLandmark } from '../src/world-tour-scene.js';
import { WORLD_THEMES } from '../src/world-tour-themes.js';

test('the right-side decoration does not cover the historic gate approach in finite races', () => {
  const blocks = item=>WORLD_THEMES.taipei.landmarks.some(landmark=>blocksLandmark('taipei',landmark,item));
  const stock=(chunk,tier)=>detailSetPlan('taipei',chunk,tier,blocks,true,false);
  const finite=(chunk,tier)=>detailSetPlan('taipei',chunk,tier,blocks,true,true);
  const sign=stock(16,'high').find(item=>item.kind==='billboard'&&item.side===1);
  assert.ok(sign && sign.distance>1990&&sign.distance<2010,'original 1.995 km board is the sightline obstruction');
  assert.deepEqual(finite(16,'high'),stock(16,'high').filter(item=>!(item.kind==='billboard'&&item.side===1)));
  for (const chunk of [14,15,17,18,19,20,23])
    assert.deepEqual(finite(chunk,'high'),stock(chunk,'high'),`unrelated chunk ${chunk}`);
  for (const tier of ['low','medium'])
    assert.deepEqual(finite(16,tier),stock(16,tier));
});

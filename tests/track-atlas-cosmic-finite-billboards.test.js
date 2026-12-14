import assert from 'node:assert/strict';
import test from 'node:test';
import { detailSetPlan } from '../src/world-tour-details.js';

test('the authored Cosmic skyline omits generic roadside advertisements without rearranging other props', () => {
  const collect=(tier,endless,finite)=>Array.from({length:84},(_,chunk)=>
    detailSetPlan('cosmic',chunk,tier,null,endless,finite)).flat();
  for(const tier of ['medium','high']){
    const old=collect(tier,true,false);
    assert.ok(old.some(({kind})=>kind==='billboard'),'legacy endless layout must still contain advertisements');
    assert.deepEqual(collect(tier,true,true),old.filter(({kind})=>kind!=='billboard'),
      'for authored scenery omit only the advertisements, retaining exact drone and beacon placements');
  }
  assert.deepEqual(collect('low',true,true),[]);
  assert.deepEqual(collect('low',true,false),[]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {detailSetPlan} from '../src/world-tour-details.js';
import {COASTAL_OUTER_BANK} from '../src/coastal-waterline.ts';

test('the seawall entrance reuses one seaward decorative slot for a low breaker',()=>{
  for(const quality of ['high','medium']){
    const shape=detailSetPlan('coastal',39,quality,null,false,true);
    const stock=detailSetPlan('coastal',39,quality,null,false,false);
    const wave=shape.find(x=>x.side===1);
    const billboard=stock.find(x=>x.side===1);
    assert.equal(wave.kind,'sea-spray');
    assert.equal(billboard.kind,'billboard');
    assert.equal(shape.length,stock.length);
    assert.deepEqual(shape.filter(x=>x.side<0),stock.filter(x=>x.side<0));
    assert.equal(wave.distance,billboard.distance);
    assert.ok(wave.offset>COASTAL_OUTER_BANK+15,'breaker sits past all static shoreline rings');
    assert.deepEqual(detailSetPlan('coastal',39,quality,null,true),stock,
      'the endless route still draws the generic prop');
  }
  assert.deepEqual(detailSetPlan('coastal',39,'low'),[]);
});

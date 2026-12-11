import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {detailSetPlan} from '../src/world-tour-details.js';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {trackFrame} from '../src/track-paths.ts';
import {COASTAL_SLIPWAY_STATION} from '../src/coastal-slipway.ts';
import {COASTAL_SEA_LEVEL} from '../src/coastal-waterline.ts';

test('the existing high sea-spray slot reaches the slipway toe and keeps its other configurations',()=>{
  const high=detailSetPlan('coastal',52,'high');
  const stock=detailSetPlan('coastal',52,'high',null,false,false);
  const wave=high.find(x=>x.side===1);
  assert.equal(wave.kind,'sea-spray');
  assert.equal(wave.distance,COASTAL_SLIPWAY_STATION);
  const inlandBillboard=x=>x.side<0&&x.kind==='billboard'&&Math.round(x.distance)===6293;
  assert.equal(stock.filter(inlandBillboard).length,1);
  assert.equal(high.length,stock.length-1);
  assert.deepEqual(high.filter(x=>x.side<0),stock.filter(x=>x.side<0&&!inlandBillboard(x)));
  assert.equal(wave.size,stock.find(x=>x.side===1).size);
  for(const quality of ['low','medium'])
    assert.deepEqual(detailSetPlan('coastal',52,quality),detailSetPlan('coastal',52,quality,null,false,false).filter(x=>!inlandBillboard(x)));
  assert.deepEqual(detailSetPlan('coastal',52,'high',null,true),stock);
  const f=trackFrame('coastal',wave.distance,true),kit=createSceneryKit();
  try{
    const group=kit.build('coastal','sea-spray',wave.size);
    kit.place(group,'coastal',wave.distance,wave.offset);
    assert.ok(Math.abs(group.position.y-COASTAL_SEA_LEVEL)<.06);
    const outward=group.position.clone().sub(new Vector3(f.point.x,0,f.point.z)).dot(new Vector3(...f.right));
    assert.ok(outward>=109&&outward<=115,'keep foam at the wet end rather than the dry upper slab');
  }finally{kit.dispose();}
});

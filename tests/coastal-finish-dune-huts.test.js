import assert from 'node:assert/strict';
import test from 'node:test';
import {detailPlan, landmarkSafePlan, roadObstacles} from '../src/world-tour-scene.js';
import {isSolidProp} from '../src/world-tour-scenery.js';
import {useCoastalVerge} from '../src/world-tour-landmark-frontage.js';

const finishHut=p=>p.side===-1&&p.kind==='beach-hut'&&p.slot===2&&p.offset===42
  &&p.distance>=9907.7&&p.distance<9907.8;
const windowHut=p=>p.side===-1&&p.kind==='beach-hut'&&p.slot===3&&p.offset===38
  &&p.distance>=9939.7&&p.distance<9939.8;

test('finite Coastal keeps the non-solid blind-wall hut off the closing dune ridge',()=>{
  const raw=landmarkSafePlan('coastal',82);
  const huts=raw.filter(finishHut);
  assert.equal(huts.length,1);
  assert.ok(huts.every(p=>!isSolidProp(p)));
  for(const tier of ['medium','high']){
    const stock=detailPlan('coastal',82,tier,false,false);
    assert.equal(stock.filter(finishHut).length,1);
    assert.ok(detailPlan('coastal',82,tier,true).some(finishHut));
    assert.deepEqual(detailPlan('coastal',82,tier,false,true),stock.filter(p=>p.kind!=='palm'&&!finishHut(p)));
  }
  assert.ok(detailPlan('coastal',82,'high',false,true).some(windowHut));
  assert.deepEqual(detailPlan('coastal',82,'low',false,true),detailPlan('coastal',82,'low',false,false));
  assert.deepEqual(useCoastalVerge(huts,()=>true),huts);
  assert.ok(!roadObstacles('coastal').some(p=>p.kind==='beach-hut'&&p.from<9907.8&&p.to>9907.7));
});

test('the coastal finish exception does not suppress other huts or offshore frontage',()=>{
  const huts=landmarkSafePlan('coastal',82).filter(finishHut);
  const keep=huts.flatMap(p=>[
    {...p,side:1}, {...p,offset:p.offset+1}, {...p,slot:p.slot+1}, {...p,distance:p.distance+1},
  ]);
  assert.deepEqual(useCoastalVerge([...huts,...keep],()=>false),keep);
});

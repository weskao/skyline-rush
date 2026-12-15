import assert from 'node:assert/strict';
import test from 'node:test';
import {detailPlan, landmarkSafePlan, roadObstacles} from '../src/world-tour-scene.js';
import {isSolidProp} from '../src/world-tour-scenery.js';
import {useCoastalVerge} from '../src/world-tour-landmark-frontage.js';

const inlandDuneWall = p => p.side===-1 && p.kind==='sea-wall'
  && ((p.slot===2 && p.offset===42 && p.distance>=8958.4 && p.distance<8958.5)
    || (p.slot===3 && p.offset===47 && p.distance>=8984 && p.distance<8984.1));

test('Coastal Horizon keeps the two inland decorative walls out of the finite sheltered dune silhouette',()=>{
  const raw=landmarkSafePlan('coastal',74);
  const walls=raw.filter(inlandDuneWall);
  assert.equal(walls.length,2);
  assert.ok(walls.every(p=>!isSolidProp(p)));
  assert.equal(detailPlan('coastal',74,'high',false,false).filter(inlandDuneWall).length,2);
  assert.equal(detailPlan('coastal',74,'medium',false,false).filter(inlandDuneWall).length,1);
  for(const tier of ['medium','high']) assert.ok(!detailPlan('coastal',74,tier,false,true).some(inlandDuneWall));
  assert.deepEqual(detailPlan('coastal',74,'low',false,true),detailPlan('coastal',74,'low',false,false));
  assert.ok(!roadObstacles('coastal').some(p=>p.kind==='sea-wall'&&p.from<8984.1&&p.to>8958.4));
  assert.deepEqual(useCoastalVerge(walls,()=>true),walls);
});
test('Coastal Horizon leaves other inland and seaward sea walls unchanged',()=>{
  const raw=landmarkSafePlan('coastal',74).filter(inlandDuneWall);
  const keep=raw.flatMap(p=>[{...p,side:1},{...p,slot:p.slot+1},{...p,distance:p.distance+1}]);
  assert.deepEqual(useCoastalVerge([...raw,...keep],()=>false),keep);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { detailPlan, landmarkSafePlan, roadObstacles } from '../src/world-tour-scene.js';
import { isSolidProp } from '../src/world-tour-scenery.js';
import { useCoastalVerge } from '../src/world-tour-landmark-frontage.js';

const marooned = item => item.kind === 'buoy' && item.side === 1 && item.slot === 3 &&
  item.distance >= 8978.6 && item.distance < 8978.7;

test('the sheltered bluff omits its single marooned buoy without losing other bay objects', () => {
  const raw = landmarkSafePlan('coastal', 74);
  const off = raw.filter(marooned);
  assert.equal(off.length,1);
  assert.equal(isSolidProp(off[0]),false);
  assert.ok(!detailPlan('coastal',74,'high',false,true).some(marooned));
  assert.ok(detailPlan('coastal',74,'high',false,false).some(marooned),'unfiltered variant is preserved');
  assert.ok(!detailPlan('coastal',74,'low',false,true).some(marooned),'already outside Low slots');
  assert.ok(detailPlan('coastal',75,'high',false,true).some(o=>o.kind==='pier'&&o.side===1&&o.distance>9095&&o.distance<9096));
  assert.ok(detailPlan('coastal',76,'high',false,true).some(o=>o.kind==='buoy'&&o.side===1&&o.distance>9218&&o.distance<9220));
  assert.ok(!roadObstacles('coastal').some(p=>p.kind==='buoy'&&p.from<8978.7&&p.to>8978.6));
  assert.deepEqual(useCoastalVerge(off,()=>true),off,'never remove a solid object');
});

const inlandBuoy = p => p.kind === 'buoy' && p.side === -1 && p.slot === 2 && p.offset === 28
  && p.distance >= 9191.5 && p.distance < 9191.6;
const rightNeighbor = p => p.kind === 'buoy' && p.side === 1 && p.slot === 3 && p.offset === 24
  && p.distance >= 9218.9 && p.distance < 9219;

test('only the authored high inland dune buoy leaves its finite sheltered-bay lane view', () => {
  const raw = landmarkSafePlan('coastal', 76);
  const [target] = raw.filter(inlandBuoy);
  const [neighbor] = raw.filter(rightNeighbor);
  assert.ok(target && neighbor && !isSolidProp(target));
  for (const quality of ['medium','high']) {
    const finite = detailPlan('coastal',76,quality,false,true);
    assert.equal(finite.filter(inlandBuoy).length,0,'high inland buoy should not be placed in a finite race');
    assert.ok(detailPlan('coastal',76,quality,false,false).some(inlandBuoy),'non-finite placement is preserved');
    if (quality==='high')assert.deepEqual(finite.find(rightNeighbor),neighbor);
  }
  assert.deepEqual(detailPlan('coastal',76,'low',false,true),detailPlan('coastal',76,'low',false,false));
  const other = {...target,distance:target.distance + 2};
  assert.deepEqual(useCoastalVerge([target,other,neighbor],()=>false),[other,neighbor]);
  assert.deepEqual(useCoastalVerge([target],()=>true),[target],'never suppress an item marked solid');
  assert.ok(!roadObstacles('coastal').some(p=>p.kind==='buoy'&&p.from<9191.6&&p.to>9191.5));
});

const additionalStrays=[
  [76,'sea-wall',3,38,9214.19,9214.20],
  [77,'buoy',0,21,9262.01,9262.02],
  [77,'buoy',2,22,9312.18,9312.19],
  [77,'buoy',3,23,9339.48,9339.49],
];
const matches = (p,[,kind,slot,offset,from,to])=>p.side===-1&&p.kind===kind&&p.slot===slot
  &&p.offset===offset&&p.distance>=from&&p.distance<to;
test('only the independently verified inland bay props leave the finished finite vista',()=> {
  for(const spec of additionalStrays){
    const [chunk]=spec, [owner]=landmarkSafePlan('coastal',chunk).filter(o=>matches(o,spec));
    assert.ok(owner&&!isSolidProp(owner));
    assert.ok(detailPlan('coastal',chunk,'high',false,false).some(o=>matches(o,spec)));
    for(const tier of ['medium','high']) assert.ok(!detailPlan('coastal',chunk,tier,false,true).some(o=>matches(o,spec)),
      `stray ${owner.kind} at ${owner.distance} should not mount`);
    assert.deepEqual(detailPlan('coastal',chunk,'low',false,true),detailPlan('coastal',chunk,'low',false,false));
    const neighbors=[{...owner,side:1},{...owner,distance:owner.distance+1},{...owner,offset:owner.offset+1}];
    assert.deepEqual(useCoastalVerge([owner,...neighbors],()=>false),neighbors);
    assert.deepEqual(useCoastalVerge([owner],()=>true),[owner]);
  }
  assert.ok(detailPlan('coastal',76,'high',false,true).some(rightNeighbor));
  assert.deepEqual(roadObstacles('coastal'),[]);
});

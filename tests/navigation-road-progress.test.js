import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampleRoadSpan, createTravelledPath} from '../src/navigation-road-progress.ts';
const at=d=>({x:d,y:0});
test('cached samples preserve road gaps and do not rewrite within a step',()=>{
 const spans=[sampleRoadSpan(at,0,64),sampleRoadSpan(at,96,160)];
 const trail=createTravelledPath();
 assert.equal(trail.update(spans,()=>0),'');
 assert.equal(trail.update(spans,()=>32),'M0.00,0.00 L16.00,0.00 L32.00,0.00');
 assert.equal(trail.update(spans,()=>35),null);
 assert.equal(trail.update(spans,()=>120),'M0.00,0.00 L16.00,0.00 L32.00,0.00 L48.00,0.00 L64.00,0.00M96.00,0.00 L112.00,0.00');
 assert.equal(trail.update(spans,()=>0),'');
});
test('only selected graph edge is orange; replacing streaming window resets cache',()=>{
 const spans=[sampleRoadSpan(at,0,64,'a'),sampleRoadSpan(at,0,64,'b')];
 const trail=createTravelledPath();
 assert.equal(trail.update(spans,id=>id==='b'?32:0),'M0.00,0.00 L16.00,0.00 L32.00,0.00');
 const shifted=[sampleRoadSpan(at,100,164)];
 assert.equal(trail.update(shifted,()=>132),'M100.00,0.00 L116.00,0.00 L132.00,0.00');
});

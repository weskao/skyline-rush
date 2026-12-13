import assert from 'node:assert/strict';
import test from 'node:test';
import { detailPlan, landmarkSafePlan } from '../src/world-tour-scene.js';
import { isSolidProp } from '../src/world-tour-scenery.js';
import { solidParts } from '../src/world-tour-solid-parts.js';

const near=(item)=>item.kind==='buoy'&&item.side===1&&item.offset<=30&&item.distance>=1420&&item.distance<1730;
const window=(cb)=>Array.from({length:9},(_,i)=>i+10).flatMap(cb);
const places=(items)=>items.map(i=>Math.round(i.distance));
const far=(item)=>item.kind==='buoy'&&item.side===1&&item.offset>30;

test('the lighthouse vista drops only four non-solid close floats on finite High',()=>{
 const original=window(c=>landmarkSafePlan('coastal',c,false,false));
 assert.deepEqual(places(original.filter(near)),[1458,1508,1663,1696]);
 assert.ok(original.filter(near).every(i=>!isSolidProp(i)&&solidParts('coastal',i).length===0));
 const high=window(c=>detailPlan('coastal',c,'high',false,true));
 assert.ok(!high.some(near),'decorative shore floats no longer crowd the lighthouse road');
 assert.deepEqual(high.filter(far),original.filter(far));
 assert.deepEqual(high.filter(i=>i.kind==='buoy'&&i.side===-1),original.filter(i=>i.kind==='buoy'&&i.side===-1));
});

test('Low and Endless keep their original floats, short Medium finite drops only slots it draws',()=>{
 const low=window(c=>detailPlan('coastal',c,'low',false,true)),endless=window(c=>detailPlan('coastal',c,'high',true,false));
 assert.deepEqual(places(low.filter(near)),[1458,1696]);
 assert.deepEqual(places(endless.filter(near)),[1458,1508,1663,1696]);
 const mid=window(c=>detailPlan('coastal',c,'medium',false,true));
 assert.ok(!mid.some(near));
});

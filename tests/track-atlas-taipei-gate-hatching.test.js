import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {appendTaipeiGateHatch,TAIPEI_GATE_HATCH} from '../src/taipei-gate-hatch.ts';
import {appendWorldTourDetailMarks,WORLD_TOUR_DETAIL_MARK_SLOTS} from '../src/world-tour-details.js';
import {trackFrame} from '../src/track-paths.ts';

test('Taipei gate approach hatchings stay flush and diagonal across the left roadway edge',()=>{
 const mesh={count:0},out=[];
 appendTaipeiGateHatch(mesh,(_mesh,i,id,s,x,y,size,origin,frame)=>out.push({i,id,s,x,y,size,origin,frame}),
   'taipei',1770,2200,1600,'high',false);
 assert.equal(out.length,TAIPEI_GATE_HATCH.length);
 for(const {id,s,x,y,size,origin,frame} of out){
   assert.equal(id,'taipei'); assert.equal(origin,1600);assert.equal(x,0);
   assert.ok(y>0&&y<.10&&size[1]<.04);
   const p=trackFrame('taipei',s,true), delta=new Vector3().copy(frame.point).sub(p.point);
   const side=new Vector3(...p.right), projected=delta.dot(side);
   assert.ok(projected>-11&&projected<-10);
   const f=new Vector3(...frame.forward),a=new Vector3(...p.forward);
   const tilt=f.angleTo(a);
   assert.ok(tilt>.4&&tilt<.8);
   assert.ok(size[2]<3.1&&size[0]<.32);
 }
 for(const [track,q,endless] of [['taipei','low',false],['taipei','high',true],['tokyo','high',false]]){
   const none={count:0};appendTaipeiGateHatch(none,()=>assert.fail('excluded mode painted'),track,1770,2200,0,q,endless);
   assert.equal(none.count,0);
 }
});

test('Gate hatches and original studs fit the same lane-mark buffer even when both are visible',()=>{
 let sawBoth=false;
 for(let from=0;from<2400;from+=12){
   const marks=[],mesh={count:0};
   appendWorldTourDetailMarks(mesh,(_m,_i,_id,s)=>marks.push(s),'taipei',from,from+138*12,from,'high',false);
   assert.equal(mesh.count,marks.length);
   assert.ok(marks.length<=WORLD_TOUR_DETAIL_MARK_SLOTS);
   sawBoth||=marks.some(s=>s<1700)&&marks.some(s=>s>1800);
 }
 assert.ok(sawBoth);
});

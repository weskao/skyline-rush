import test from 'node:test';
import assert from 'node:assert/strict';
import * as details from '../src/world-tour-details.js';

test('Taipei edge studs reuse the lane-mark draw without shifting at a streamed ribbon boundary',()=>{
  assert.equal(typeof details.appendTaipeiApproachStuds,'function');
  const collect=(id, start, end, quality='high',endless=false)=>{
    const mesh={count:30}, positions=[];
    details.appendTaipeiApproachStuds(mesh,(_mesh,index,track,s,lateral,height,size,origin,frame)=>{
      assert.equal(_mesh,mesh);
      positions.push({index,track,s,lateral,height,size,origin,frame});
    },id,start,end,start+42,quality,endless);
    assert.equal(mesh.count,30+positions.length);
    return positions;
  };
  const initial=collect('taipei',0,1700);
  assert.equal(initial.length,162);
  assert.ok(initial.length<=details.TAIPEI_APPROACH_STUD_SLOTS);
  assert.ok(initial.every(p=>p.index>=30&&p.track==='taipei'&&Math.abs(p.lateral)===10.64
    && p.height<.09&&p.size[0]<.6&&p.size[2]<.75));
  const positions=items=>items.map(row=>[row.s,row.lateral,row.height,row.size]);
  const firstByStation=new Map(initial.map(row=>[row.s,row.frame]));
  for(const row of collect('taipei',295,686,'medium')){
    assert.equal(row.frame, firstByStation.get(row.s),'reuse immutable route frames across chunk rebuilds');
  }
  assert.deepEqual(positions(collect('taipei',295,686,'medium')),
    positions(initial.filter(row=>row.s>=295&&row.s<686)));
  for(const [id,q,endless] of [['taipei','low',false],['taipei','high',true],['tokyo','high',false],['alpine','medium',false]]){
    assert.deepEqual(collect(id,0,1700,q,endless),[]);
  }
  assert.deepEqual(collect('taipei',1700,2100),[]);
});

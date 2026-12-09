import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

const banks=c=>c.group.children.filter(o=>o.name==='monsoon-jungle-river-valley-terrain');

test('Monsoon shallow rain drain reuses the uphill terrain draw with matching stream seams',()=>{
  const s=720,frame=sampleMonsoonRoute('ground',s),guide=new Vector3(...frame.right);
  const fits=(geo,lateral,lift)=>{
    const x=frame.point[0]+guide.x*lateral, z=frame.point[2]+guide.z*lateral;
    const y=monsoonTerrainHeight(s,lateral)+lift;
    const p=geo.getAttribute('position');
    return Array.from({length:p.count},(_,i)=>i).some(i=>Math.hypot(x-p.getX(i),y-p.getY(i),z-p.getZ(i))<.004);
  };
  const opts=[{from:480,to:720,quality:'high'},{from:720,to:960,quality:'medium'}];
  const run=opts.map(o=>createMonsoonRuinsChunk(o)), low=createMonsoonRuinsChunk({...opts[0],quality:'low'});
  try{
    for(const c of run){
      assert.equal(banks(c).length,2);
      const terrain=banks(c)[0].geometry;
      assert.ok(fits(terrain,-15.45,.38)&&fits(terrain,-15.94,.11)&&fits(terrain,-16.54,.4));
      assert.equal(fits(terrain,-12.9,.38),false,'all stone remains outside the 27 m roadway');
      assert.equal(terrain.getAttribute('position').count,terrain.getAttribute('color').count);
    }
    assert.equal(fits(banks(low)[0].geometry,-15.94,.11),false,'low quality retains the original shoulder');
  }finally{[...run,low].forEach(c=>c.dispose());}
});

test('switching to Low on a live chunk suppresses the detail indices without reallocating',()=>{
  const c=createMonsoonRuinsChunk({from:720,to:960,quality:'high'});
  const [bank, opposite]=banks(c);
  const geo=bank.geometry, untouched=opposite.geometry.drawRange.count;
  try {
    assert.ok(geo.userData.drainFirstIndex > 0 && geo.userData.drainFirstIndex < geo.index.count);
    c.update(7,false,'low');
    assert.strictEqual(bank.geometry,geo);
    assert.equal(geo.drawRange.count,geo.userData.drainFirstIndex);
    assert.equal(opposite.geometry.drawRange.count,untouched);
    c.update(8,false,'high');
    assert.ok(geo.drawRange.count >= geo.index.count);
  } finally { c.dispose(); }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as poses from '../scripts/atlas-fixed-poses.mjs';

test('an absolute motion clock does not depend on synthetic race mileage or warmup frames', () => {
  assert.equal(typeof poses.atlasFixedIdleTime,'function','fixed captures need an explicit pre-render clock adapter');
  for(const elapsed of [0,15,3880/45,9850/45]){
    for(const warmup of [0,.142,23/60]){
      assert.ok(Math.abs(elapsed+poses.atlasFixedIdleTime(elapsed,warmup,0,60.25)-60.25)<1e-10);
      assert.equal(elapsed+poses.atlasFixedIdleTime(elapsed,warmup,0,0),0);
      assert.equal(poses.atlasFixedIdleTime(elapsed,warmup,11,null),elapsed+11+warmup);
    }
  }
});

test('absolute fixture clock and legacy time offset are separate, validated review modes',()=>{
  assert.equal(typeof poses.parseAtlasFixedClock,'function');
  const parse=poses.parseAtlasFixedClock;
  assert.deepEqual(parse(undefined,undefined,false),{timeOffset:0,absoluteTime:null});
  assert.deepEqual(parse(undefined,'51.2',true),{timeOffset:0,absoluteTime:51.2});
  assert.deepEqual(parse('11',undefined,true),{timeOffset:11,absoluteTime:null});
  assert.throws(()=>parse(undefined,'0',false),/requires fixed visual poses/);
  assert.throws(()=>parse('0','0',true),/cannot be combined/);
  for(const bad of ['','-2','1e2','60s','601'])assert.throws(()=>parse(undefined,bad,true),/ATLAS_FIXED_ABSOLUTE_TIME_S/);
});

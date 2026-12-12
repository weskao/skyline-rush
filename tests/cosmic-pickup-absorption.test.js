import assert from 'node:assert/strict';
import test from 'node:test';
import * as vfx from '../src/pickup-collect-vfx.js';

test('the finite Cosmic pickup-only cap covers close can and cell absorption, not their approach',()=>{
  assert.equal(typeof vfx.absorbingPickupScale,'function');
  const scale=vfx.absorbingPickupScale;
  for(const tier of ['can','cell']){
    assert.equal(scale(.9,tier,false,true,4,0,0),.055);
    assert.equal(scale(.07,tier,false,true,-4,0,0),.055);
    assert.equal(scale(.01,tier,false,true,4,0,0),.04);
    assert.equal(scale(.9,tier,false,false,4,0,0),.9);
    assert.equal(scale(.9,tier,false,true,12,0,0),.9);
    assert.equal(scale(.9,tier,false,true,4,-2.8,0),.9);
    assert.equal(scale(.9,tier,false,true,4,0,2.1),.9);
  }
  assert.equal(scale(.8,'tank',true,false,4,0,0),.115);
  assert.equal(scale(.8,'tank',false,true,4,0,0),.8);
  assert.equal(scale(.8,'overcharge',false,true,4,0,0),.8);
});

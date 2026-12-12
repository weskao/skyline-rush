import test from 'node:test';
import assert from 'node:assert/strict';
import * as visuals from '../src/courses/dune-atmosphere.ts';

test('the original dune dust front clears on the same timeline as the descent blue sky',()=>{
  for(const quality of ['medium','high']){
    const mix=metres=>visuals.duneDustWallMix('dune-tempest','track',false,quality,metres);
    assert.equal(mix(250),1);
    assert.equal(mix(2820),1);
    assert.equal(mix(3150),.5);
    assert.equal(mix(3480),0);
    assert.equal(mix(5100),0);
  }
});

test('Dune dust wall leaves all Low and alternate sky looks unchanged',()=>{
  for(const args of [['dune-tempest','track',false,'low',250],['dune-tempest','rain',false,'high',250],
    ['dune-tempest','track',true,'high',250],['canyon','track',false,'high',250],
    ['dune-tempest','track',false,'high',NaN]]) assert.equal(visuals.duneDustWallMix(...args),0);
});

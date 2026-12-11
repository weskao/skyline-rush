import assert from 'node:assert/strict';
import test from 'node:test';
import { chasePickupTier, closePickupScale } from '../src/pickup-chase-visibility.ts';

test('Canyon only applies the pre-collection scaling to an elevated cell on the finite shortcut',()=>{
  assert.equal(chasePickupTier('canyon',false,true),'cell');
  assert.equal(chasePickupTier('canyon',false,false),null);
  assert.equal(chasePickupTier('canyon',true,true),null);
  assert.equal(chasePickupTier('monsoon-ruins',false,false),'tank');
  assert.equal(chasePickupTier('monsoon-ruins',true,true),null);
  assert.equal(chasePickupTier('dune-tempest',false,true),null);
});
test('the 5.510 km marker stays readable until it is close to the chase camera and centred on the avatar',()=>{
  assert.ok(Math.abs(closePickupScale(.027,.002,.022)-.15)<.001);
  assert.ok(closePickupScale(3,.002,.022)>.15&&closePickupScale(3,.002,.022)<1);
  for(const args of [[5.5,0,0],[1,2.8,0],[1,0,2.1],[100,0,0],[0,0,0]]){
    assert.equal(closePickupScale(...args),1);
  }
});

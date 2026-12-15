import assert from 'node:assert/strict';
import test from 'node:test';
import { absorbingPickupScale } from '../src/pickup-collect-vfx.js';

test('the airborne Tokyo tank stays clear for its full fast collection animation', () => {
  const scale = (tier, distance, cross = .03, altitude = .0125, tokyo = true) =>
    absorbingPickupScale(.7,tier,false,false,distance,cross,altitude,false,tokyo);
  for (const metres of [11.99, 12.033333333, 16.67, 20.5])
    assert.equal(scale('tank',metres),.045);
  assert.equal(scale('tank',22),.7);
  assert.equal(scale('tank',12,3),.7);
  assert.equal(scale('tank',12,.03,2.2),.7);
  assert.equal(scale('tank',12,.03,.0125,false),.7);
  assert.equal(scale('cell',12.03),.7);
  assert.equal(scale('cell',11.99),.055);
});

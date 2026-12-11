import assert from 'node:assert/strict';
import test from 'node:test';
import { canyonCliffAt } from '../src/canyon-escarpment.ts';

test('Canyon entry keeps the outer vista open without changing the inland cut or gap',()=>{
  for(const bay of [9,16,26,29,34]){
    const right=canyonCliffAt(bay,1), left=canyonCliffAt(bay,-1);
    assert.ok(right.height<33, `outer skyline remains too tall at ${right.metres} m`);
    assert.ok(right.lane>88, `outboard sandstone remains too close at ${right.metres} m`);
    assert.ok(right.base<=-20);
    const texture=.5+.5*Math.sin(bay*1.97-.4);
    assert.equal(left.height,33+texture*27);
    assert.equal(left.lane,-(62+bay%4*4));
    assert.equal(left.base,-14);
  }
  const earlier=canyonCliffAt(3,1), approach=canyonCliffAt(41,1), last=canyonCliffAt(47,1);
  assert.equal(earlier.base,-14);
  assert.ok(approach.lane<100 && approach.height>33 && approach.base>-20);
  assert.equal(last.base,-26);
  assert.equal(last.lane,102);
  const finish=canyonCliffAt(114,1);
  assert.equal(finish.base,-14);
  assert.ok(finish.height<=23);
});

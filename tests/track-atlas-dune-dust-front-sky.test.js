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

test('the dust wall reaches the right-hand sky in the 1.05 km reference view without filling the opposite verge',()=>{
  const lobe=visuals.DUNE_DUST_WALL_LOBE;
  assert.ok(lobe,'share the authored world-space lobe with the existing sky shader');
  const forward=[-.6294,-.7771],right=[.7771,-.6294];
  const facing=angle=>forward.map((x,i)=>x*Math.cos(angle)+right[i]*Math.sin(angle));
  const coordinate=angle=>facing(angle).reduce((s,x,i)=>s+x*lobe.span[i],0);
  assert.ok(coordinate(-.43)<lobe.clearSide,'left cliff stays clear');
  assert.ok(coordinate(0)<lobe.clearSide,'road horizon does not receive the storm centre');
  assert.ok(coordinate(.59)>lobe.fullSide,'storm upper edge can be seen at the far right');
  assert.match(visuals.DUNE_DUST_WALL_GLSL,/float side=dot\(dir\.xz,vec2\([^\n]+\)\);/);
});

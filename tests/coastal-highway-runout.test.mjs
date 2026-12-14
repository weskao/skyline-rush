import assert from 'node:assert/strict';
import test from 'node:test';
import {atlasClassicRunoutExpectedOffset,supportsAtlasFixedRunout} from '../scripts/atlas-fixed-poses.mjs';

test('Coastal Highway runout is anchored to its actual finish instead of the car origin', ()=>{
  assert.equal(supportsAtlasFixedRunout('coast'),true);
  for(const m of [30,95,180]){
    const relative=atlasClassicRunoutExpectedOffset('coast',5000+m,0,0);
    assert.ok(relative,'a re-centred racing camera must not validate the car at origin');
    assert.ok(relative.every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(relative[0],relative[2])-m)<.25);
  }
  assert.equal(supportsAtlasFixedRunout('harbor-circuit'),false,'the loop has no independent runout');
});

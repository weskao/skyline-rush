import test from 'node:test';
import assert from 'node:assert/strict';
import * as backdrop from '../src/classic-backdrop.ts';

test('the normal sheltered bay gains pale sunset light without changing the earlier coast or other presets',()=>{
  const sky=(distance,id='coastal',preset='track',endless=false,quality='high')=>
    backdrop.coastalShelteredSky?.(id,preset,endless,quality,distance) ?? 0;
  assert.equal(sky(6560),0);
  assert.equal(sky(6650),0);
  assert.ok(sky(7050)>.4 && sky(7050)<.7);
  assert.equal(sky(7800),1);
  assert.equal(sky(10220),1,'the finish buffer does not reset the palette');
  assert.equal(sky(8800,'coast'),0,'Coastal Highway is not changed');
  assert.equal(sky(8800,'coastal','night'),0);
  assert.equal(sky(8800,'coastal','track',true),0);
  assert.equal(sky(8800,'coastal','track',false,'low'),0);
  assert.equal(sky(NaN),0);
});

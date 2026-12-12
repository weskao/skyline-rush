import assert from 'node:assert/strict';
import test from 'node:test';
import * as palette from '../src/effects-palette.ts';

test('Canyon dry finite medium/high drifts use warm low-running gravel particles',()=>{
  for(const q of ['medium','high']){
    const opt=palette.driftMistLook('canyon',q,false,false);
    const [r,g,b]=opt.color;
    assert.ok(r>g&&g>b);
    assert.ok(opt.lift<.8&&opt.size>=.55&&opt.opacity<=.3);
  }
});
test('rain, Low, endless and all other routes keep the existing drift mist profile',()=>{
  for(const args of [['canyon','low',false,false],['canyon','high',true,false],
    ['canyon','high',false,true],['aurora','high',false,false]]){
    assert.deepEqual(palette.driftMistLook(...args),{color:palette.mist,size:.55,lift:.8,opacity:.3});
  }
});

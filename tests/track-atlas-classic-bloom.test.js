import assert from 'node:assert/strict';
import test from 'node:test';
import { atlasClassicRaceBloom, configureRaceLookBloom } from '../src/track-detail-look.ts';

const coast={bloomStrength:x=>x,bloomThreshold:x=>x};
const sample=(id,{quality='high',preset='track',endless=false,racing=true,boost=0,upcoming=false,tour=false}={})=>{
  const pass={enabled:true,strength:0,threshold:0};
  configureRaceLookBloom(pass,quality,id,preset,endless,racing,boost,upcoming,tour,coast);
  return pass;
};

test('finite Canyon and Aurora keep a restrained racing bloom with the same shared presets',()=>{
  for(const id of ['canyon','aurora']){
    const unboosted=sample(id), boosted=sample(id,{boost:1});
    assert.ok(unboosted.enabled && unboosted.strength>0 && unboosted.strength<=.16);
    assert.ok(unboosted.threshold>=1.6);
    assert.ok(boosted.strength>unboosted.strength && boosted.strength<=.21);
    assert.equal(boosted.threshold,unboosted.threshold);
    assert.equal(atlasClassicRaceBloom(id,'track',false,true),atlasClassicRaceBloom(id,'track',false,true));
    assert.equal(sample(id,{quality:'low'}).enabled,false);
    for(const opt of [{endless:true},{racing:false},{preset:'night'}])
      assert.deepEqual(sample(id,opt),{enabled:true,strength:.42,threshold:1.1});
  }
  assert.deepEqual(sample('cosmic',{tour:true}),{enabled:true,strength:.085,threshold:1.1});
  assert.deepEqual(sample('skyfall-archipelago',{upcoming:true}),{enabled:true,strength:.09,threshold:1.65});
  assert.deepEqual(sample('neon'),{enabled:true,strength:.42,threshold:1.1});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {Color} from 'three';
import {configureStormlineAtlasKey} from '../src/upcoming-lighting.ts';

test('a storm-grey key replaces the purple cast only for normal finite high and medium',()=>{
  const color=new Color('#b48cff');
  const args=['stormline-megacity','track','high',false,true];
  configureStormlineAtlasKey(color,...args);
  assert.equal(color.getHexString(),'a8bfd5');
  configureStormlineAtlasKey(color,'stormline-megacity','track','medium',false,true);
  assert.equal(color.getHexString(),'a8bfd5');
  for(const [preset,quality,endless,active] of [['clear','high',false,true],['track','low',false,true],['track','high',true,true],['track','high',false,false]]){
    configureStormlineAtlasKey(color,...args);
    configureStormlineAtlasKey(color,'stormline-megacity',preset,quality,endless,active);
    assert.equal(color.getHexString(),'b48cff');
  }
});
test('unrelated track and other explicit light colors are not overwritten',()=>{
  const c=new Color('#eedd77');
  configureStormlineAtlasKey(c,'coastal','track','high',false,true);
  assert.equal(c.getHexString(),'eedd77');
  configureStormlineAtlasKey(c,'stormline-megacity','track','low',false,true);
  assert.equal(c.getHexString(),'eedd77');
  configureStormlineAtlasKey(c,'stormline-megacity','track','high',false,true);
  assert.equal(c.getHexString(),'eedd77');
});

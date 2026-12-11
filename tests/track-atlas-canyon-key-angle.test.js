import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import * as lighting from '../src/upcoming-lighting.ts';

test('only the authored Canyon key gets a higher sun direction, without changing azimuth',()=>{
  const angle=new Vector3(-170,100,-190);
  lighting.configureCanyonAtlasKeyDirection(angle,'canyon','track','high',false,true);
  assert.deepEqual(angle.toArray(),[-170,160,-190]);
  for(const [preset,quality,endless,running] of [['rain','high',false,true],['track','low',false,true],
    ['track','medium',true,true],['track','high',false,false]]){
    angle.y=160;
    lighting.configureCanyonAtlasKeyDirection(angle,'canyon',preset,quality,endless,running);
    assert.deepEqual(angle.toArray(),[-170,100,-190]);
  }
  const other=new Vector3(-400,230,260);
  lighting.configureCanyonAtlasKeyDirection(other,'aurora','track','high',false,true);
  assert.deepEqual(other.toArray(),[-400,230,260]);
});

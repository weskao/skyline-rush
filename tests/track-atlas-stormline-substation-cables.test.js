import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { stormlineSubstationParts } from '../src/courses/stormline-substation.ts';

const frame=()=>({point:[0,0,0],right:[1,0,0],up:[0,1,0]});

test('Stormline power yard uses bounded high-detail sagging cables in the existing instance batch',()=>{
  const {primary,detail}=stormlineSubstationParts('skyline-finish',[132],24,frame);
  const wire=0x394653;
  const wires=detail.filter(s=>s.color===wire);
  assert.equal(wires.length,34);
  assert.equal(primary.some(s=>s.color===wire),false);
  assert.ok(primary.length+detail.length<175);
  const points=wires.map(s=>new Vector3().setFromMatrixPosition(s.matrix));
  const top=points.filter(v=>v.y>22), low=points.filter(v=>v.y<12);
  assert.equal(top.length,18);
  assert.equal(low.length,16);
  assert.ok(top.some(v=>v.y<31)&&top.some(v=>v.y>32));
  assert.ok(low.some(v=>v.y<5.4)&&low.some(v=>v.y>5.4));
  assert.ok(points.every(v=>v.x < -35));
});

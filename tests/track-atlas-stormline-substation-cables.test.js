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

test('the Stormline bushings terminate each low cable in porcelain collars and capped amber housings',()=>{
  const {primary,detail}=stormlineSubstationParts('skyline-finish',[132],24,frame);
  const porcelain=0xb6c6c0, bronze=0xbea66f;
  const terminals=detail.filter(p=>p.color===bronze);
  assert.equal(terminals.length,4);
  assert.ok(primary.filter(p=>p.color===porcelain).length>=8,'Low retains the visible porcelain collars');
  assert.ok(primary.length+detail.length<175,'the existing opaque instance budget still holds');
  const cables=detail.filter(p=>p.color===0x394653).map(p=>new Vector3().setFromMatrixPosition(p.matrix));
  for(const entry of terminals){
    const end=new Vector3().setFromMatrixPosition(entry.matrix);
    assert.ok(end.y>6&&end.y<7);
    assert.ok(cables.some(point=>end.distanceTo(point)<2),'the cable ends attach to a capped insulator');
  }
});

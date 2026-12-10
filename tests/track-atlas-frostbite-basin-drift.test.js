import test from 'node:test';
import assert from 'node:assert/strict';
import { FROSTBITE_TRACK, frostbiteFrame } from '../src/courses/frostbite-race.ts';
import { frostbiteBasinDrift } from '../src/courses/frostbite-basin-drift.ts';

test('Frostbite basin ice ridges continue into the finish runoff without touching the drivable corridor',()=>{
  const {length}=FROSTBITE_TRACK;
  const raw=(s,lane)=>{
    const f=frostbiteFrame(Math.min(s,length)), extra=Math.max(0,s-length);
    const x=f.point.x+f.right[0]*lane+extra*f.forward[0];
    const z=f.point.z+f.right[2]*lane+extra*f.forward[2];
    return frostbiteBasinDrift(x,z);
  };
  for(let s=10000;s<=length+1100;s+=7)
    for(const lane of [-35,-14,-8,0,8,14,35]) assert.equal(raw(s,lane),0,`${s} lane ${lane}`);
  let drifts=0,runoff=0;
  for(let s=10100;s<=length+800;s+=12)for(const lane of [-100,-84,84,100]){
    const y=raw(s,lane);
    assert.ok(Number.isFinite(y) && y>=0 && y<=31);
    if(y>3){drifts++;if(s>length)runoff++;}
  }
  assert.ok(drifts>30 && runoff>16);
});

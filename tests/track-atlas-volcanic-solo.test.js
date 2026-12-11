import test from 'node:test';
import assert from 'node:assert/strict';
import {createRace,stepRace} from '../src/game.js';
import {atlasClassicSoloInput,atlasSoloCruiseSpeed} from './fixtures/atlas-classic-solo.mjs';

for(const shortcuts of [false,true]) test('Volcanic solo replay finishes without kerb contact '+(shortcuts?'via three shortcuts':'on the ground'),()=>{
  const race=createRace('volcanic-crown',{mode:'classic'});
  race.phase='racing';
  race.traffic.length=0;
  race.rivals.length=0;
  const car=race.player, used=new Map();
  const branches=shortcuts?race.sections.filter(s=>s.type==='shortcut'):[];
  for(let i=0;i<24000&&race.phase==='racing';i++){
    const branch=branches.find(s=>car.distance>=s.from-225&&car.distance<s.to+2);
    const before=car.distance;
    stepRace(race,atlasClassicSoloInput(car,undefined,true,branch,atlasSoloCruiseSpeed(race.trackId)),1/60);
    if(branch&&car.inShortcut)used.set(branch.from,(used.get(branch.from)??0)+car.distance-before);
  }
  assert.equal(race.phase,'finished');
  assert.equal(car.distance,15963);
  assert.equal(car.collisions,0);
  if(shortcuts) assert.equal(branches.length,3);
  for(const s of branches) assert.ok(used.get(s.from)>=(s.to-s.from)*.95);
});

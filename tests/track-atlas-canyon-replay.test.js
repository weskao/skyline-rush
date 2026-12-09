import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace } from '../src/game.js';
import { canyonSoloReplayInput } from './fixtures/atlas-canyon-solo.mjs';

test('Canyon solo diagnostic follows real physics from grid to finish, crossing the canyon cleanly',()=>{
  const race=createRace('canyon',{mode:'classic'});
  race.phase='racing';
  race.traffic.length=0;race.rivals.length=0;
  const car=race.player;
  const gap=race.sections.find(section=>section.type==='gap');
  let altitudeInGap=Infinity;
  for(let tick=0;tick<60*200&&race.phase==='racing'&&!car.recovery;tick++){
    stepRace(race,canyonSoloReplayInput(car,gap,true),1/60);
    if(car.distance>=gap.from&&car.distance<gap.to)altitudeInGap=Math.min(altitudeInGap,car.altitude);
  }
  assert.equal(race.phase,'finished');
  assert.equal(car.distance,10000);
  assert.equal(car.falls,0);
  assert.equal(car.collisions,0);
  assert.ok(Number.isFinite(altitudeInGap)&&altitudeInGap>2.5);
});

test('Canyon solo diagnostic physically enters and exits the 500 m elevated shortcut',()=>{
  const race=createRace('canyon',{mode:'classic'});
  race.phase='racing';
  race.traffic.length=0;race.rivals.length=0;
  const car=race.player;
  const gap=race.sections.find(section=>section.type==='gap');
  const shortcut=race.sections.find(section=>section.type==='shortcut');
  let metres=0;
  for(let tick=0;tick<60*200&&race.phase==='racing'&&!car.recovery;tick++){
    const before=car.distance;
    stepRace(race,canyonSoloReplayInput(car,gap,true,shortcut),1/60);
    if(car.inShortcut)metres+=car.distance-before;
  }
  assert.equal(race.phase,'finished');
  assert.equal(car.falls,0);
  assert.equal(car.collisions,0);
  assert.ok(metres>480,'the actual elevated corridor carries the car for over 480 m');
});

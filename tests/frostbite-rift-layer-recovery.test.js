import assert from 'node:assert/strict';
import test from 'node:test';
import { requestRaceReset, stepRace } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { SHORTCUT_TOLERANCE, SPAN_LANDING } from '../src/road-falls.ts';
const dt=1/60;
function onRift(toEnd,altitude,dx=0,spanState=true){
  const race=createRace('frostbite-canyon',{mode:'custom',rivals:0,traffic:'off',items:false});
  const span=race.sections.find(s=>s.span),floor=span.altitude-SHORTCUT_TOLERANCE;
  const pos={distance:span.to-toEnd,x:span.x+dx,altitude:floor+altitude,span:spanState,verticalSpeed:0,speed:0};
  race.phase='racing';
  Object.assign(race.player,pos);
  return {race,span,floor};
}
test('manual Reset retains the physically supported Rift landing ramp and does not re-fall',()=>{
  for(const toEnd of [5,34,56]){
    const {race,span,floor}=onRift(toEnd,0),car=race.player;
    stepRace(race,{},dt);
    assert.ok(car.span&&car.altitude===floor&&!car.recovery,'authoritative existing ramp holds the player');
    assert.equal(requestRaceReset(race),true);
    for(let i=0;i<240&&car.recovery;i++)stepRace(race,{},dt);
    assert.equal(car.recovery,undefined);
    assert.equal(car.altitude,floor);
    assert.equal(car.span,true);
    assert.ok(car.distance>=span.to-SPAN_LANDING&&car.distance<span.to);
    stepRace(race,{},dt);
    assert.equal(car.falls,0);
    assert.equal(car.altitude,floor);
  }
});
test('Rift flight before the ramp is not on a support and a real fall still uses the bypass',()=>{
  const air=onRift(SPAN_LANDING+35,2);
  assert.equal(requestRaceReset(air.race),true);
  assert.equal(air.race.player.recovery.seat.deckLayer,undefined);
  const {race,span}=onRift(56,0,-4),car=race.player;
  stepRace(race,{},dt);
  assert.equal(car.recovery?.reason,'fall');
  for(let i=0;i<240&&car.recovery;i++)stepRace(race,{},dt);
  assert.equal(car.span,false);
  assert.equal(car.altitude,0);
  assert.ok(car.distance<=span.from);
});

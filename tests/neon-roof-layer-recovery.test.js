import assert from 'node:assert/strict';
import test from 'node:test';
import { requestRaceReset, stepRace } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { NEON_ROOF_HEIGHT, onNeonRoof } from '../src/neon-roof.ts';
const dt=1/60;
const decks=[[690,705.8,9.24],[705.8,894.2,NEON_ROOF_HEIGHT],[894.2,910,9.24]];
function at(distance,altitude,x=0){
  const race=createRace('neon',{mode:'custom',rivals:0,traffic:'off',items:false});
  race.phase='racing';
  Object.assign(race.player,{distance,x,altitude,verticalSpeed:0,speed:0});
  return race;
}
for (const [from,to,height] of decks) test('Neon roof and road retain their original height at '+from,()=>{
  for(const distance of [from+.01,(from+to)/2,to-.01])for(const altitude of [height,0]){
    const race=at(distance,altitude),car=race.player;
    assert.equal(onNeonRoof(race,car),Boolean(altitude));
    assert.equal(requestRaceReset(race),true);
    for(let i=0;i<240&&car.recovery;i++){
      stepRace(race,{},dt);
      if(car.recovery?.reseated&&!altitude)assert.ok(car.altitude+1.8<4,'reset shell stays below ceiling throughout touchdown');
    }
    assert.equal(car.recovery,undefined,'reset completes');
    assert.equal(car.altitude,altitude,'settled on the original layer');
    if(altitude){
      assert.ok(car.distance>=from&&car.distance<to,'seat is on the same roof segment');
      assert.equal(onNeonRoof(race,car),true);
    }
    stepRace(race,{},dt);
    assert.equal(car.altitude,altitude,'first resumed frame retains support');
    assert.equal(car.falls,0);
  }
});
test('Neon jump above a roof is not mistaken for roof support',()=>{
  const race=at(800,10.2);
  assert.equal(requestRaceReset(race),true);
  assert.equal(race.player.recovery.seat.deckLayer,undefined);
});

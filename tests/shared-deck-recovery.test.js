import assert from 'node:assert/strict';
import test from 'node:test';
import { requestRaceReset, stepRace } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { DECK_DEPTH, SHORTCUT_HALF_WIDTH, SHORTCUT_TOLERANCE, roadRecoveryFade } from '../src/road-falls.ts';
import { propTouches } from '../src/car-collisions.js';
import { chooseDeckLayerSeat } from '../src/deck-layer-recovery.ts';
const maps=['frostbite-canyon','stormline-megacity','volcanic-crown','monsoon-ruins'];
const raceAt=id=>createRace(id,{mode:'custom',rivals:0,traffic:'off',items:false});
const dt=1/60;
for(const id of maps)test(id+' manual reset stays on the real shortcut deck or underneath it',()=>{
  const sections=raceAt(id).sections.filter(s=>s.deck&&!s.span);
  assert.equal(sections.length,id==='volcanic-crown'?1:2,id+' physical deck coverage');
  for(const s of sections){
    const upper=(s.altitude??0)-SHORTCUT_TOLERANCE;
    assert.ok(upper>0);
    for(const layer of [upper,0]){
      const race=raceAt(id);assert.equal(race.course,undefined);
      race.phase='racing';
      Object.assign(race.player,{distance:(s.from+s.to)/2,x:s.x,altitude:layer,verticalSpeed:0,speed:0});
      assert.equal(requestRaceReset(race),true);
      let settled=false;
      for(let i=0;i<240&&race.player.recovery;i++){
        stepRace(race,{},dt);
        if(race.player.recovery&&!race.player.recovery.reseated)continue;
        settled=true;
        assert.ok(race.player.distance>=s.from&&race.player.distance<s.to,id+' seat remains by the original deck');
        assert.ok(Math.abs(race.player.x-s.x)<SHORTCUT_HALF_WIDTH,id+' seat remains inside its supported lane');
        if(layer)assert.ok(race.player.altitude>=upper,id+' no drop through the solid deck');
        else assert.ok(race.player.altitude+1.8<=upper-DECK_DEPTH,id+' body stays below the slab during descent');
        assert.ok(!race.props.some(p=>propTouches(p,race.player,race.player.distance)),id+' stays clear while settling');
      }
      assert.equal(settled,true);
      assert.equal(race.player.recovery,undefined);
      assert.equal(race.player.altitude,layer);
      stepRace(race,{},dt);
      assert.equal(race.player.altitude,layer,id+' same support after control is restored');
      assert.equal(race.player.falls,0);
    }
  }
});

test('an unsupported jump does not get a layered respawn anchor',()=>{
  for(const id of maps){
    const race=raceAt(id);
    const s=race.sections.find(s=>s.deck&&!s.span);
    race.phase='racing';
    Object.assign(race.player,{distance:(s.from+s.to)/2,x:s.x,altitude:.8,verticalSpeed:4,speed:0});
    assert.equal(requestRaceReset(race),true);
    assert.equal(race.player.recovery.seat.deckLayer,undefined);
  }
});

test('a moving obstruction keeps a reset covered on its original level until the pocket clears',()=>{
  const race=raceAt('stormline-megacity');
  const s=race.sections.find(s=>s.deck&&!s.span);
  const altitude=s.altitude-SHORTCUT_TOLERANCE;
  const obstacle={from:s.from-20,to:s.to+20,left:s.x-20,right:s.x+20,bottom:altitude-.1,top:altitude+2,speed:8};
  race.phase='racing';
  Object.assign(race.player,{distance:(s.from+s.to)/2,x:s.x,altitude,verticalSpeed:0,speed:0});
  race.props.push(obstacle);
  assert.equal(requestRaceReset(race),true);
  for(let i=0;i<100&&!race.player.recovery?.waitingForSafeSeat;i++)stepRace(race,{},dt);
  assert.equal(race.player.recovery?.waitingForSafeSeat,true);
  assert.equal(roadRecoveryFade(race.player.recovery),1);
  assert.equal(race.player.recovery.reseated,false);
  obstacle.from=s.to+100;
  obstacle.to=s.to+120;
  for(let i=0;i<100&&race.player.recovery;i++)stepRace(race,{},dt);
  assert.equal(race.player.recovery,undefined);
  assert.equal(race.player.altitude,altitude);
  assert.equal(race.player.falls,0);
});

test('same-layer seat uses the race vehicle envelope, not the smaller prop-touch body',()=>{
  const race=raceAt('frostbite-canyon');
  const s=race.sections.find(s=>s.deck&&!s.span);
  const distance=(s.from+s.to)/2, altitude=s.altitude-SHORTCUT_TOLERANCE;
  race.phase='racing';
  Object.assign(race.player,{distance,x:s.x,altitude,verticalSpeed:0,speed:0});
  assert.equal(requestRaceReset(race),true);
  const recovery=race.player.recovery;
  race.traffic.push({distance:recovery.seat.distance,x:s.x+1.95,altitude,speed:0});
  const fit=chooseDeckLayerSeat(race,recovery);
  assert.ok(fit);
  assert.ok(Math.abs(fit.placement.x-(s.x+1.95))>=2.4 ||
    Math.abs(fit.distance-recovery.seat.distance)>=4.85,'no peer collision at the new seat');
});

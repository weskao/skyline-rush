import assert from 'node:assert/strict';
import test from 'node:test';
import { requestRaceReset, stepRace } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { carOf, placeCourseCar } from '../src/course-race.ts';
import { routeLength } from '../src/course-route-frame.ts';
import { roadRecoveryFade } from "../src/road-falls.ts";
const dt=1/60;
const sample={
  'dune-tempest':['canyon-air-crossing'],
  'skyfall-archipelago':['a-air','b-air','c-air'],
};
function onEdge(id,edgeId,localS,altitude=0,speed=0){
  const race=createRace(id,{mode:'custom',rivals:0,traffic:'off',items:false});
  race.phase='racing';
  const car=race.player, distance=2400+localS;
  Object.assign(car,{distance,x:0,altitude,verticalSpeed:0,speed});
  placeCourseCar(race.course,'YOU',edgeId,localS,car);
  return race;
}
for(const [id,edges] of Object.entries(sample))test(id+' resets on the actual takeoff/landing pad, not the ground twin',()=>{
  const spec=createRace(id,{mode:'custom',rivals:0,traffic:'off',items:false}).course.spec;
  for(const edge of edges){
    const [[gapStart,gapEnd]]=spec.noRoad[edge];
    const end=routeLength(spec.graph,edge);
    for(const [from,to] of [[0,gapStart],[gapEnd,end]])for(const s of [from+.001,Math.min(from+40,to-.001),to-.001]){
      const race=onEdge(id,edge,s),player=race.player, prev=player.distance, c=carOf(race.course,'YOU');
      const checkpoint=c.travel.nextCheckpoint, rejects=race.course.rejections,score=player.score,rings=player.rings;
      assert.equal(requestRaceReset(race),true);
      for(let i=0;i<240&&player.recovery;i++)stepRace(race,{},dt);
      assert.equal(player.recovery,undefined);
      assert.equal(c.travel.currentEdgeId,edge,'original flight edge');
      assert.ok(c.travel.localS>from+2.7&&c.travel.localS<to-2.7,'both axles sit within the same supported pad');
      assert.ok(player.distance<=prev,'a safety inset does not credit progress');
      assert.equal(c.travel.nextCheckpoint,checkpoint);
      assert.equal(player.score,score);
      assert.equal(player.rings,rings);
      stepRace(race,{},dt);
      assert.equal(player.falls,0);
      assert.equal(race.course.rejections,rejects);
    }
    const air=onEdge(id,edge,(gapStart+gapEnd)/2,1);
    assert.equal(requestRaceReset(air),true);
    assert.equal(air.player.recovery.seat.course.edgeId,spec.recoveryEdge[edge],'unsupported flight keeps authentic ground recovery');
  }
});

test('an occupied pad waits under reset cover and an actual hole still causes normal recovery',()=>{
  const race=onEdge('dune-tempest','canyon-air-crossing',27),car=race.player;
  const obstacle={from:2380,to:2480,left:-20,right:20,bottom:-1,top:6,speed:10};
  race.props.push(obstacle);
  assert.equal(requestRaceReset(race),true);
  for(let i=0;i<100&&!car.recovery?.waitingForSafeSeat;i++)stepRace(race,{},dt);
  assert.equal(car.recovery?.waitingForSafeSeat,true);
  assert.equal(roadRecoveryFade(car.recovery),1);
  assert.equal(car.recovery.reseated,false);
  obstacle.from=2490;
  obstacle.to=2520;
  for(let i=0;i<100&&car.recovery;i++)stepRace(race,{},dt);
  assert.equal(car.recovery,undefined);
  assert.equal(carOf(race.course,'YOU').travel.currentEdgeId,'canyon-air-crossing');
  const fall=onEdge('dune-tempest','canyon-air-crossing',500,.01);
  stepRace(fall,{},dt);
  assert.equal(fall.player.recovery?.reason,'fall');
  assert.equal(fall.player.recovery?.seat.course.edgeId,'canyon-switchbacks');
});

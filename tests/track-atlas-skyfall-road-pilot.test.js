import test from 'node:test';
import assert from 'node:assert/strict';
import {createRace,stepRace} from '../src/game.js';
import {createAtlasGraphPilot} from './fixtures/atlas-graph-solo.mjs';

test('Skyfall road replay brakes, stays on the actual ground branches and never flies',()=>{
  const race=createRace('skyfall-archipelago',{mode:'classic'});
  race.phase='racing';
  race.traffic.length=0;
  race.rivals.length=0;
  const graphCar=race.course.cars.get('YOU'), car=race.player, visited=new Set();
  const pilot=createAtlasGraphPilot(race.course.spec,'road');
  assert.deepEqual(pilot.expected,[]);
  for(let i=0;i<24000&&race.phase==='racing'&&!car.recovery;i++){
    visited.add(graphCar.travel.currentEdgeId);
    const {input}=pilot.step(graphCar.travel,car);
    assert.equal(input.fly,false);
    stepRace(race,input,1/60);
  }
  assert.deepEqual([...visited],race.course.spec.graph.groundRoute);
  assert.equal(race.phase,'finished');
  assert.equal(car.distance,16462);
  assert.equal(car.collisions,0);
  assert.equal(car.falls,0);
});

test('the existing Skyfall flight diagnostic still targets all three flight paths',()=>{
  const race=createRace('skyfall-archipelago',{mode:'classic'});
  assert.deepEqual(createAtlasGraphPilot(race.course.spec).expected,Object.keys(race.course.spec.noRoad));
});

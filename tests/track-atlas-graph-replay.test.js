import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace } from '../src/game.js';
import { createAtlasGraphPilot } from './fixtures/atlas-graph-solo.mjs';

for(const [id,branches] of [['dune-tempest',1],['skyfall-archipelago',3]]){
  test(id+' solo pilot finishes through every open flight gap using only real inputs',()=>{
    const race=createRace(id,{mode:'classic'});
    race.phase='racing';race.traffic.length=0;race.rivals.length=0;
    const p=race.player,car=race.course.cars.get('YOU');
    const pilot=createAtlasGraphPilot(race.course.spec);
    const cleared=new Map();
    for(let i=0;i<60*400&&race.phase==='racing'&&!p.recovery;i++){
      const current=car.travel;
      const {input,inGap}=pilot.step(current,p);
      if(inGap)cleared.set(current.currentEdgeId,Math.min(cleared.get(current.currentEdgeId)??Infinity,p.altitude));
      stepRace(race,input,1/60);
    }
    assert.equal(race.phase,'finished');
    assert.equal(car.travel.finished,true);
    assert.equal(race.course.rejections,0);
    assert.equal(p.falls,0);
    assert.equal(p.collisions,0);
    assert.equal(cleared.size,branches);
    assert.ok([...cleared.values()].every(h=>h>3));
  });
}

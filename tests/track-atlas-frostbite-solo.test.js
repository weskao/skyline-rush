import test from 'node:test';
import assert from 'node:assert/strict';
import {createRace,stepRace} from '../src/game.js';
import {atlasClassicSoloInput,atlasSoloCruiseSpeed} from './fixtures/atlas-classic-solo.mjs';

function replay(shortcutRoute){
  const race=createRace('frostbite-canyon',{mode:'classic'});
  race.phase='racing';
  race.traffic.length=0;
  race.rivals.length=0;
  const car=race.player, reached=new Set();
  const branches=race.sections.filter(x=>x.type==='shortcut');
  for(let i=0;i<24000&&race.phase==='racing';i++){
    const branch=shortcutRoute?branches.find(s=>car.distance>=s.from-225&&car.distance<s.to+2):undefined;
    stepRace(race,atlasClassicSoloInput(car,undefined,true,branch,atlasSoloCruiseSpeed(race.trackId)),1/60);
    if(branch&&car.inShortcut)reached.add(branch.from);
  }
  assert.equal(race.phase,'finished');
  assert.equal(car.distance,13799);
  assert.equal(car.collisions,0);
  assert.equal(reached.size,shortcutRoute?3:0);
}
test('the Frostbite diagnostic steers and brakes through icy mainline curves',()=>replay(false));
test('the same driver still completes all three Frostbite shortcuts',()=>replay(true));

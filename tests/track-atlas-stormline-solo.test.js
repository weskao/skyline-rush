import test from 'node:test';
import assert from 'node:assert/strict';
import {createRace,stepRace} from '../src/game.js';
import {atlasClassicSoloInput,atlasSoloCruiseSpeed} from './fixtures/atlas-classic-solo.mjs';

function replay(shortcutRoute){
  const race=createRace('stormline-megacity',{mode:'classic'});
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
  assert.equal(car.distance,14458);
  assert.equal(car.collisions,0);
  assert.equal(reached.size,shortcutRoute?3:0);
}
test('the solo diagnostic uses normal controls to finish Stormline without rail contact',()=>replay(false));
test('the same pilot still takes all three Stormline shortcuts',()=>replay(true));
test('keep the authored speed of other atlas diagnostics',()=>{
  assert.equal(atlasSoloCruiseSpeed('alpine'),82);
  assert.equal(atlasSoloCruiseSpeed('coastal'),Infinity);
});

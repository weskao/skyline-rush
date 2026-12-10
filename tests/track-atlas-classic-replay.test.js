import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRace, stepRace } from '../src/game.js';
import { atlasClassicSoloInput } from './fixtures/atlas-classic-solo.mjs';

test('Canyon solo diagnostic follows real physics from grid to finish, crossing the canyon cleanly',()=>{
  const race=createRace('canyon',{mode:'classic'});
  race.phase='racing';
  race.traffic.length=0;race.rivals.length=0;
  const car=race.player;
  const gap=race.sections.find(section=>section.type==='gap');
  let altitudeInGap=Infinity;
  for(let tick=0;tick<60*200&&race.phase==='racing'&&!car.recovery;tick++){
    stepRace(race,atlasClassicSoloInput(car,gap,true),1/60);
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
    stepRace(race,atlasClassicSoloInput(car,gap,true,shortcut),1/60);
    if(car.inShortcut)metres+=car.distance-before;
  }
  assert.equal(race.phase,'finished');
  assert.equal(car.falls,0);
  assert.equal(car.collisions,0);
  assert.ok(metres>480,'the actual elevated corridor carries the car for over 480 m');
});

test('Aurora solo diagnostic crosses the snow gallery and elevated shortcut with real controls',()=>{
  const race=createRace('aurora',{mode:'classic'});
  race.phase='racing';race.traffic.length=0;race.rivals.length=0;
  const car=race.player, shortcut=race.sections.find(section=>section.type==='shortcut');
  let metres=0, reachedTunnel=false;
  for(let tick=0;tick<60*220&&race.phase==='racing'&&!car.recovery;tick++){
    const before=car.distance;
    stepRace(race,atlasClassicSoloInput(car,undefined,true,shortcut),1/60);
    reachedTunnel||=car.section==='tunnel'&&car.altitude===0;
    if(car.inShortcut)metres+=car.distance-before;
  }
  assert.equal(race.phase,'finished');
  assert.equal(car.falls,0);assert.equal(car.collisions,0);
  assert.ok(reachedTunnel&&metres>480);
});


test('World Tour replay only accepts a covered track and refuses conflicting replay modes',()=>{
  const probe=(patch)=>spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs'],{
    env:{...process.env,ATLAS_SWEEP_M:'-1',...patch},encoding:'utf8',timeout:5000,
  });
  assert.match(probe({ATLAS_TOUR_DRIVE:'tokyo'}).stderr,/Unsupported World Tour replay track/);
  assert.match(probe({ATLAS_TOUR_DRIVE:'taipei',ATLAS_AURORA_FULL_DRIVE:'1'}).stderr,/Choose one driven flight probe/);
});

test('measured mainline replay rejects unvalidated track IDs before starting the browser',()=>{
  const result=spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs'],{
    env:{...process.env,ATLAS_SWEEP_M:'-1',ATLAS_MEASURED_DRIVE:'tokyo'},encoding:'utf8',timeout:5000,
  });
  assert.match(result.stderr,/Unsupported measured mainline replay track/);
  const flight=spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs'],{
    env:{...process.env,ATLAS_SWEEP_M:'-1',ATLAS_MEASURED_DRIVE:'skyfall-archipelago',ATLAS_MEASURED_ROUTE:'shortcut'},
    encoding:'utf8',timeout:5000,
  });
  assert.match(flight.stderr,/Measured graph routes need a branch-specific replay/);
});

test('the Atlas CLI reports invalid replay options before loading browser dependencies',()=>{
  const blockBrowser = `import {registerHooks} from 'node:module';
    registerHooks({resolve(name,ctx,next){
      if (name === 'vite' || name === '@playwright/test') throw Error('browser dependency loaded before input validation');
      return next(name,ctx);
    }});`;
  const result = spawnSync(process.execPath,[
    '--import', 'data:text/javascript,'+encodeURIComponent(blockBrowser),
    'scripts/verify-track-atlas-browser.mjs',
  ],{
    env:{...process.env,ATLAS_TOUR_DRIVE:'taipei',ATLAS_AURORA_FULL_DRIVE:'1'},
    encoding:'utf8', timeout:10000,
  });
  assert.ifError(result.error);
  assert.equal(result.status,1);
  assert.match(result.stderr,/Choose one driven flight probe/);
});

test('Alpine solo replay uses the real brake after speed boosts instead of hitting the descent barrier',()=>{
  for(const flight of [false,true]){
    const race=createRace('alpine',{mode:'classic'});
    race.phase='racing';race.traffic.length=0;race.rivals.length=0;
    const car=race.player,shortcut=flight?race.sections.find(section=>section.type==='shortcut'):undefined;
    let metres=0,braked=false;
    for(let tick=0;tick<60*220&&race.phase==='racing'&&!car.recovery;tick++){
      const input=atlasClassicSoloInput(car,undefined,true,shortcut,82);
      braked||=input.brake===true;
      const before=car.distance;
      stepRace(race,input,1/60);
      if(car.inShortcut)metres+=car.distance-before;
    }
    assert.equal(race.phase,'finished');
    assert.equal(car.collisions,0);
    assert.equal(car.falls,0);
    assert.ok(braked,'driver brakes after the game grants a boost');
    assert.ok(flight?metres>480:metres===0);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {requestRaceReset, setLayoutSeed, stepRace} from '../src/game.js';
import {createRace} from '../src/race-factory.ts';
import {propTouches} from '../src/car-collisions.js';
import {TOKYO_RAIL,TOKYO_TRAIN,TOKYO_RUN_ON,tokyoRunOnCentre} from '../src/tokyo-layout.ts';
import {tokyoRailBridges,tokyoLineTrainCentre} from '../src/tokyo-rail-bridge.ts';
const SEED=7,DECK=TOKYO_TRAIN.height,DURATION=18;
const tracks=tokyoRailBridges().filter(row=>row.solid);
const train=p=>p.kind==='train'||p.kind==='line-train';
function ready(s,x,altitude,t){
  setLayoutSeed(()=>SEED);
  const race=createRace('tokyo',{mode:'custom',rivals:0,traffic:'off',items:false});
  race.phase='racing';race.elapsed=t;
  Object.assign(race.player,{distance:s,x,altitude,verticalSpeed:0,speed:0});
  race.moveProps(race);
  return race;
}
const passAt=(row,x)=>{
  for(let k=0;k<14400;k++)if(Math.abs(tokyoLineTrainCentre(row,SEED,k/60)-x)<1)return k/60;
  throw new Error('no live train reaches fixture');
};
function finish(race,hz,layer,lo,hi){
  const car=race.player;
  const limit=Math.ceil(DURATION*hz);
  let landed=false;
  for(let i=0;i<limit&&car.recovery;i++){
    stepRace(race,{},1/hz);
    if(!car.recovery||car.recovery.reseated){
      landed=true;
      assert.ok(car.altitude>=layer-1e-8&&(!layer||car.altitude<=layer+2.2));
      assert.ok(car.distance>=lo&&car.distance<hi,'seat within original station structure');
      assert.ok(!race.props.some(p=>train(p)&&propTouches(p,car,car.distance)),'train crosses neither the released nor settling car');
    }
  }
  assert.equal(landed,true,'bounded wait for the actual train to move clear');
  assert.equal(car.recovery,undefined,'recovery ended');
  assert.equal(car.altitude,layer);
  for(let i=0;i<Math.floor(hz*.20);i++){
    stepRace(race,{},1/hz);
    assert.ok(!race.props.some(p=>train(p)&&propTouches(p,car,car.distance)),'safe immediately after restoration');
  }
}
for(const hz of [30,60,120])test('manual reset retains the mainline and run-on upper/lower positions at '+hz+' Hz',()=>{
  for(const s of [TOKYO_RAIL.from+22,5000,TOKYO_RAIL.to+41]){
    const x=s>TOKYO_RAIL.to?tokyoRunOnCentre(s)+2:2;
    for(const layer of [0,DECK]){
      const race=ready(s,x,layer,7);
      assert.ok(requestRaceReset(race));
      finish(race,hz,layer,TOKYO_RAIL.from-87,TOKYO_RAIL.to+87);
      if(layer&&race.player.distance>=TOKYO_RAIL.to)
        assert.ok(Math.abs(race.player.x-tokyoRunOnCentre(race.player.distance))<TOKYO_RUN_ON.halfWidth);
    }
  }
});

test('a short across-road bridge waits for an active train rather than dropping to the road, R or contact',()=>{
  const row=tracks.find(b=>b.to-b.from<6.5&&b.at<1000);
  assert.ok(row,'a real drivable short crossing');
  const distance=(row.from+row.to)/2,t=passAt(row,0);
  for(const action of ['manual','collision','below']){
    const layer=action==='below'?0:row.height;
    const race=ready(distance,0,layer,t);
    if(action==='collision'){
      for(let i=0;i<10&&!race.player.recovery;i++)stepRace(race,{},1/60);
      assert.equal(race.player.collisions,1);
      assert.ok(race.player.recovery?.impact,'an actual crossing train hit ran the animation');
    }else assert.equal(requestRaceReset(race),true);
    finish(race,60,layer,row.from,row.to);
    assert.equal(race.player.collisions,action==='collision'?1:0,'no repeat impact');
  }
});

test('a genuinely blocked rear pocket can use a clear nearby seat on that same short deck',()=>{
  const row=tracks.find(b=>b.to-b.from<6.5&&b.at<1000),t=passAt(row,0)+12;
  const race=ready(row.from+1.45,0,row.height,t);
  race.props.push({from:row.from-.2,to:row.from+1.6,left:-11,right:11,bottom:row.height,top:row.height+3,kind:'fixture'});
  race.props.sort((a,b)=>a.from-b.from);
  const score=race.player.score,falls=race.player.falls;
  assert.ok(requestRaceReset(race));
  finish(race,60,row.height,row.from,row.to);
  assert.ok(race.player.distance>row.from+1.45);
  assert.equal(race.player.score,score);
  assert.equal(race.player.falls,falls);
});

import {atlasClassicSoloInput} from './atlas-classic-solo.mjs';

export function initializeNeonFlightChecks(race,fly){
  return fly ? race.sections.filter(s=>s.type==='shortcut').map(s=>({
    ...s, metres:0, samples:0, minAltitude:null, maxAltitude:null, enteredAt:null, exitedAt:null, landingAt:null
  })) : [];
}

export function advanceNeonRace(race,marks,stepRace){
  const car=race.player, previous=car.distance;
  const mark=marks.find(s=>previous>=s.from-225&&previous<s.to+2);
  const wasInShortcut=!!car.inShortcut;
  const input=atlasClassicSoloInput(car,undefined,true,mark);
  stepRace(race,input,1/60);
  if(car.inShortcut&&mark){
    mark.metres+=car.distance-previous;
    mark.samples++;
    mark.minAltitude=Math.min(mark.minAltitude??Infinity,car.altitude);
    mark.maxAltitude=Math.max(mark.maxAltitude??0,car.altitude);
    mark.enteredAt??=car.distance;
  }
  if(wasInShortcut&&!car.inShortcut){
    const exited=marks.findLast(m=>m.enteredAt!==null&&m.exitedAt===null);
    if(exited)exited.exitedAt=car.distance;
  }
  if(car.altitude===0){
    const landed=marks.findLast(m=>m.exitedAt!==null&&m.landingAt===null);
    if(landed)landed.landingAt=car.distance;
  }
  return input;
}

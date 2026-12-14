import {atlasClassicSoloInput} from './atlas-classic-solo.mjs';
export const spiralMainGaps=sections=>sections.filter(s=>s.type==='gap');
/** Reuse the established solo inputs, extend the first-gap selector to all three. */
export function skySpiralSoloInput(car,gaps,shortcut){
 const active=gaps.find(g=>car.distance>=g.from-125&&car.distance<g.to+18);
 return atlasClassicSoloInput(car,active,true,shortcut);
}
export function markSpiralGaps(gaps) {
 return gaps.map(({from,to})=>({from,to,samples:0,minAltitude:null,entry:false,exit:false,groundedSamples:0}));
}
export function noteSpiralGap(marks, priorDistance, car) {
 for(const m of marks) {
  if(priorDistance<m.from&&car.distance>=m.from)m.entry=true;
  if(priorDistance<m.to&&car.distance>=m.to)m.exit=true;
  if(car.distance>=m.from&&car.distance<m.to){
   m.samples++;
   m.minAltitude=Math.min(m.minAltitude??Infinity,car.altitude);
   if(car.altitude<=0)m.groundedSamples++;
  }
 }
}

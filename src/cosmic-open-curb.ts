import { MathUtils } from 'three';

const TRANSITION=72, RISE=.86;
/** Lift the existing shoulder's top on the open decks, not the low-gravity passage. */
export function cosmicOpenCurbRise(station:number) {
  const begin=station<7250?5536:7700;
  const end=station<7250?7250:8520;
  return RISE*MathUtils.smoothstep(Math.min(station-begin,end-station),0,TRANSITION);
}

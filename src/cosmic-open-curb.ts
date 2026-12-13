import { MathUtils } from 'three';

const TRANSITION=72, RISE=.86;
const OPEN_DECKS = [[1080,2772],[3624,4920],[5536,7250],[7700,8520]] as const;

/** Lift the existing shoulder in open view, leaving the flight lanes and tunnel clear. */
export function cosmicOpenCurbRise(station:number) {
  for(const [begin,end] of OPEN_DECKS) {
    if(station>begin&&station<end)
      return RISE*MathUtils.smoothstep(Math.min(station-begin,end-station),0,TRANSITION);
  }
  return 0;
}

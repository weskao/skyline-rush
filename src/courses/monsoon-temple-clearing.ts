import { MathUtils } from 'three';

/** The ruined courtyard is low vegetation, not an empty cut through the forest.
 * Smooth metre-based edges keep streamed chunks and quality tiers consistent. */
export function monsoonTempleClearing(station:number,lateral:number):number {
  const distance=MathUtils.smoothstep(station,4850,5160)*(1-MathUtils.smoothstep(station,5395,5550));
  if(!distance)return 0;
  return distance * MathUtils.smoothstep(lateral,-174,-147) * (1-MathUtils.smoothstep(lateral,-43,-22));
}

import type { Group } from 'three';
import { createTaipeiRiverbank } from './taipei-riverbank.ts';
import { createTaipeiMarketBarriers } from './taipei-market-barriers.ts';

export function createTaipeiRaceRoadside(parent:Group,shaderParent:Group=parent){
  const riverbank=createTaipeiRiverbank(parent,shaderParent), barriers=createTaipeiMarketBarriers(parent);
  return {
    update(track:string,distance:number,quality:string,time:number,reducedMotion:boolean,endless:boolean){
      riverbank.update(track,distance,quality,time,reducedMotion,endless);
      barriers.update(track,distance,endless);
    },
    dispose(){riverbank.dispose();barriers.dispose();},
  };
}

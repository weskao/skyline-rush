import type { Group } from 'three';
import { createTaipeiDaylightGround, createTaipeiGapGround, createTaipeiGateGround, createTaipeiMarketGround } from './taipei-daylight-ground.ts';
import { createTaipeiRiverbank } from './taipei-riverbank.ts';
import { createTaipeiMarketBarriers } from './taipei-market-barriers.ts';
import { createTaipeiGatePlanting, createTaipeiOfficePlanting, createTaipeiRiverPlanting } from './taipei-office-planting.ts';

export function createTaipeiRaceRoadside(parent:Group,shaderParent:Group=parent){
  const riverbank=createTaipeiRiverbank(parent,shaderParent), barriers=createTaipeiMarketBarriers(parent), planting=createTaipeiOfficePlanting(shaderParent,parent===shaderParent?undefined:parent);
  const gatePlanting=createTaipeiGatePlanting(shaderParent,parent===shaderParent?undefined:parent);
  const riverPlanting=createTaipeiRiverPlanting(shaderParent,parent===shaderParent?undefined:parent);
  const gateGround=createTaipeiGateGround(parent), daylight=createTaipeiDaylightGround(parent), marketGround=createTaipeiMarketGround(parent), gapGround=createTaipeiGapGround(parent);
  return {
    shaderSample:riverbank.shaderSample,
    update(track:string,distance:number,quality:string,time:number,reducedMotion:boolean,endless:boolean){
      riverbank.update(track,distance,quality,time,reducedMotion,endless);
      barriers.update(track,distance,endless);
      planting.update(track,distance,quality,endless);
      gatePlanting.update(track,distance,quality,endless);
      riverPlanting.update(track,distance,quality,endless);
      gateGround.update(track,distance,quality,endless);
      daylight.update(track,distance,quality,endless);
      marketGround.update(track,distance,quality,endless);
      gapGround.update(track,distance,quality,endless);
    },
    dispose(){riverbank.dispose();barriers.dispose();planting.dispose();gatePlanting.dispose();riverPlanting.dispose();gateGround.dispose();daylight.dispose();marketGround.dispose();gapGround.dispose();},
  };
}

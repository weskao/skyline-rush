import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3 } from 'three';
import { RACE_TRACKS, ROAD_LIMIT, SHORTCUT_HALF_WIDTH } from '../src/game.js';
import { trackPoint } from '../src/track-paths.ts';
import { createSceneryKit, SCENERY_CHUNK_METRES, terrainHeight } from '../src/world-tour-scenery.js';
import { detailPlan } from '../src/world-tour-scene.js';

test('the first Cosmic debris field leaves room for road and shortcut flight at each quality',()=>{
  const cosmic=RACE_TRACKS.cosmic;
  const shortcut=cosmic.sections.find(section=>section.type==='shortcut');
  assert.ok(shortcut);
  const metreStep=2, hullMargin=3;
  const route=Array.from({length:1+cosmic.length/metreStep},(_,i)=>{
    const metres=i*metreStep;
    const branch=metres>=shortcut.from&&metres<=shortcut.to;
    return {point:trackPoint('cosmic',metres,true),
      margin:Math.max(ROAD_LIMIT,branch?Math.abs(shortcut.x)+SHORTCUT_HALF_WIDTH:0)+hullMargin+metreStep/2};
  });
  const box=new Box3(),kit=createSceneryKit();
  try {
    for(const quality of ['low','medium','high']){
      const debris=Array.from({length:Math.ceil(3410/SCENERY_CHUNK_METRES)},(_,chunk)=>
        detailPlan('cosmic',chunk,quality,true,true)).flat()
        .filter(item=>item.kind==='asteroid'&&item.distance<=3410);
      assert.ok(debris.some(item=>item.side===1)&&debris.some(item=>item.side===-1));
      let minimum=Infinity;
      for(const item of debris){
        const model=kit.build('cosmic',item.kind,item.size);
        const rise=terrainHeight('cosmic',item.distance,item.side,item.offset,quality==='low');
        box.setFromObject(kit.place(model,'cosmic',item.distance,item.side*item.offset,rise,true));
        for(const {point,margin} of route){
          const x=Math.max(box.min.x-point.x,0,point.x-box.max.x);
          const z=Math.max(box.min.z-point.z,0,point.z-box.max.z);
          minimum=Math.min(minimum,Math.hypot(x,z)-margin);
        }
      }
      assert.ok(minimum>0,`${quality}: debris crosses the reserved flight/road envelope by ${-minimum} m`);
      console.log(`Cosmic ${quality}: ${debris.length} debris groups; ${minimum.toFixed(2)} m after clearance allowances`);
    }
  }finally{kit.dispose();}
});

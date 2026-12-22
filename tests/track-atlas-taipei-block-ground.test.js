import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Raycaster, Vector3 } from 'three';
import { trackFrame } from '../src/track-paths.ts';
import { createTaipeiRaceRoadside } from '../src/taipei-race-roadside.ts';
import { TAIPEI_RIVER_WATER_Y } from '../src/taipei-riverbank.ts';

const LAND=/block ground|gate plaza ground|temple market ground|land between blocks|sidewalk planting|quay and level river/i;
const down=new Vector3(0,-1,0), ray=new Raycaster();

function land(root,s){
  const grounds=[];
  root.traverse(o=>{if(o.isMesh&&LAND.test(o.name)&&o.visible){o.updateMatrixWorld(true);grounds.push(o);}});
  const {point:{x,y,z},right}=trackFrame('taipei',s,true), across=new Vector3(...right);
  return lateral=>{
    ray.set(new Vector3(x,y+1,z).addScaledVector(across,lateral),down);
    const hit=ray.intersectObjects(grounds,false)[0];
    if(!hit)return;
    // The river is level in the world while the road climbs beside it: its own water is not a hole.
    if(lateral>76&&Math.abs(hit.point.y-TAIPEI_RIVER_WATER_Y)<.01)return -1;
    return hit.point.y-y-right[1]*lateral;
  };
}

// Before a portal the driver looks past the wall at the land beside the underpass, so those stations count too.
test('land reaches 110 m out along the whole lap, underpasses included, instead of the blue horizon plane',()=>{
  const root=new Group(), scene=createTaipeiRaceRoadside(root);
  try{
    for(const quality of ['medium','high']){
      const bare=[];
      for(let s=0;s<=10_000;s+=20){
        scene.update('taipei',s,quality,0,true,false);
        const at=land(root,s);
        for(const lateral of [-110,-80,-60,-38,-24,24,38,60,80,110]){
          const y=at(lateral);
          if(!(y>-1.3&&y<.6))bare.push(`${s} m / ${lateral}`);
        }
      }
      assert.deepEqual(bare,[],`${quality} land`);
    }
  }finally{scene.dispose();}
});

test('the land between blocks never covers a driving lane',()=>{
  const root=new Group(), scene=createTaipeiRaceRoadside(root);
  try{
    for(let s=0;s<=10_000;s+=20){
      scene.update('taipei',s,'high',0,true,false);
      const mesh=root.getObjectByName('Taipei land between blocks');
      if(!mesh?.visible)continue;
      const at=land(root,s);
      for(const lateral of [-12,0,12])assert.equal(at(lateral),undefined,`lane at ${s} / ${lateral}`);
      // Mid-parcel the paving is the surface you see; the land only runs under it.
      if([1300,2300,4100,5800].includes(s))for(const lateral of [-30,30])assert.ok(at(lateral)>-.25,`parcel on top at ${s}`);
    }
  }finally{scene.dispose();}
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Raycaster, Vector3 } from 'three';
import { trackFrame } from '../src/track-paths.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { createTaipeiRaceRoadside } from '../src/taipei-race-roadside.ts';

const LAND=/block ground|gate plaza ground|temple market ground|land between blocks|sidewalk planting|quay and level river/i;
const walls=RACE_TRACKS.taipei.sections.filter(s=>/tunnel/.test(s.type));
const underpass=s=>walls.some(w=>s>=w.from&&s<w.from+24*Math.ceil((w.to-w.from-12)/24));
const down=new Vector3(0,-1,0), ray=new Raycaster();

function land(root,s){
  const grounds=[];
  root.traverse(o=>{if(o.isMesh&&LAND.test(o.name)&&o.visible){o.updateMatrixWorld(true);grounds.push(o);}});
  const {point:{x,y,z},right}=trackFrame('taipei',s,true), across=new Vector3(...right);
  return lateral=>{
    ray.set(new Vector3(x,y+1,z).addScaledVector(across,lateral),down);
    const hit=ray.intersectObjects(grounds,false)[0];
    return hit&&hit.point.y-y-right[1]*lateral;
  };
}

test('houses on every open Taipei block stand on land, not on the blue horizon plane',()=>{
  const root=new Group(), scene=createTaipeiRaceRoadside(root);
  try{
    for(const quality of ['medium','high']){
      const bare=[];
      for(let s=0;s<=10_000;s+=20){
        if(underpass(s))continue;
        scene.update('taipei',s,quality,0,true,false);
        const at=land(root,s);
        for(const lateral of [-38,-24,24,38]){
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
    }
  }finally{scene.dispose();}
});

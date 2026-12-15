import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {trackFrame} from '../src/track-paths.ts';

test('Alpine, Coastal and Tokyo continue their own side terrain beside the rear apron',()=>{
  const kit=createSceneryKit();
  try{
    for(const [id,yieldAt,streets] of [['alpine',29,null],['coastal',-29,null],['tokyo',21,'high-kit'],['tokyo',21,null]]){
      const f=trackFrame(id,0), forward=new Vector3(...f.forward), right=new Vector3(...f.right);
      const terrain=kit.terrain(id,0,!streets,false,streets,true,true,streets?'high':'low',true);
      terrain.updateMatrixWorld(true);
      for(const s of [-72,-30,-.25,.25]){
        const point=new Vector3(f.point.x,f.point.y+90,f.point.z).addScaledVector(forward,s).addScaledVector(right,yieldAt);
        const hit=new Raycaster(point,new Vector3(0,-1,0),0,140).intersectObject(terrain,true);
        assert.ok(hit.length,id+' native bank '+s+' '+yieldAt+' '+streets);
      }
    }
  }finally{kit.dispose();}
});

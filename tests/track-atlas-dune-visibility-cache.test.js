import assert from 'node:assert/strict';
import test from 'node:test';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
test('Dune updates tile visibility only after its exact strict culling window changes',()=>{
  const terrain=createDuneTerrain(), tiles=terrain.group.children;
  let writes=0;
  for(const tile of tiles){
    let visible=tile.visible;
    Object.defineProperty(tile,'visible',{configurable:true,get:()=>visible,set(value){visible=value;writes++;}});
  }
  const matches=(x,z)=>{
    terrain.update(x,z,'low');
    for(const tile of tiles){
      const q=tile.position;
      assert.equal(tile.visible,Math.max(Math.abs(q.x-x),Math.abs(q.z-z))<1200,[x,z,q.x,q.z]);
    }
  };
  try{
    matches(0,0);
    const first=writes;
    for(let i=1;i<=24;i++)matches(i,-i);
    assert.equal(writes,first,'moving the camera inside the same grid window must not rewrite all tiles');
    for(const tile of [tiles[0],tiles[31],tiles[102]]){
      const {x,z}=tile.position;
      for(const n of [-1200,1200]){
        for(const epsilon of [-1e-9,0,1e-9]){
          matches(x+n+epsilon,z);
          matches(x,z+n+epsilon);
        }
      }
    }
    matches(5000,-7200);
    matches(Infinity,0);
    const empty=writes;
    matches(NaN,0);
    matches(0,-Infinity);
    assert.equal(writes,empty,'identical hidden state on invalid coordinates requires no work');
    matches(0,0);
  }finally{terrain.dispose();}
});

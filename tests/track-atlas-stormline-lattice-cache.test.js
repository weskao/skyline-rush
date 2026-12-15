import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Scene } from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';

function collect(race,prefix){
 const result=[];race.group.traverse(o=>{if(o.geometry&&o.name.startsWith(prefix))result.push(o.geometry);});return result;
}
test('a Stormline race shares original tower and road buffers without sharing mutable pose attributes or another race lifecycle',()=>{
 const originalBox=new BoxGeometry(), a=createStormlineRaceScene(new Scene()),b=createStormlineRaceScene(new Scene());
 try{
  const towers=collect(a,'stormline:buildings:'),roads=collect(a,'stormline:road:');
  assert.equal(towers.length,52);
  assert.equal(roads.length,53);
  assert.equal(new Set(towers).size,towers.length,'each chunk retains its own facade attribute, bounds and culling');
  for(const name of ['position','normal','uv']){
   const first=towers[0].getAttribute(name);
   assert.deepEqual(first.array,originalBox.getAttribute(name).array);
   assert.equal(new Set(towers.map(g=>g.getAttribute(name))).size,1,'share the immutable '+name+' template');
  }
  assert.deepEqual(towers[0].index.array,originalBox.index.array);
  assert.equal(new Set(towers.map(g=>g.index)).size,1);
  const facades=towers.map(g=>g.getAttribute('atlasStormFacade')).filter(Boolean);
  assert.equal(new Set(facades).size,facades.length);
  const grid=new Map();
  for(const [n,g] of roads.entries()){
    const count=g.index.count-(n===0?6:0);
    if(n===0){
      const gridRow=g.getAttribute('position').count-2;
      assert.deepEqual(Array.from(g.index.array.slice(-6)),[gridRow,gridRow+1,0,gridRow+1,1,0], 'apron joins the initial authored row');
    }
    if(n!==0){
      const before=grid.get(count);
      if(before)assert.equal(before,g.index);
      else grid.set(count,g.index);
    }
    for(let row=0;row<count/6;row++){
      const i=row*2;
      assert.deepEqual(Array.from(g.index.array.slice(row*6,row*6+6)),[i,i+1,i+2,i+1,i+3,i+2]);
    }
  }
  assert.equal(grid.size,12);
  assert.equal(new Set(roads.map(g=>g.getAttribute('position'))).size,roads.length);
  const other=collect(b,'stormline:buildings:')[0], still=other.index;
  assert.notEqual(still,towers[0].index,'different races own their own caches');
  let disposed=0;other.addEventListener('dispose',()=>disposed++);
  a.dispose();
  b.update(8500,5,false,'low');b.update(8500,5,false,'high');
  assert.equal(other.index,still);
  assert.equal(disposed,0);
  b.dispose();
  assert.equal(disposed,1);
 }finally{originalBox.dispose();a.dispose();b.dispose();}
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';
import { ROAD_LIMIT } from '../src/game.js';

test('windward sea barriers are grounded outside the existing racing line',async()=>{
 const {windwardCoastalParapet}=await import('../src/coastal-windward-parapet.ts');
 const rock=createSceneryKit(), down=new Vector3(0,-1,0);
 try{
  let groups=0, triangles=0, footSamples=0;
  for(let from=2880;from<=4320;from+=120){
   const d=windwardCoastalParapet(from,from+120);
   if(!d.faces.length)continue;
   groups++;triangles+=d.faces.length/3;
   assert.equal(d.points.length,d.colors.length);
   const old=[-1,0,1].map(i=>rock.terrain('coastal',from/120+i,false,true,null,true,false));
   for(const chunk of old)chunk.updateMatrixWorld(true);
   for(const row of d.rows){
    const f=trackFrame('coastal',row.metres,true);
    for(const index of [row.start,row.start+5]){
     const start=new Vector3(...d.points.slice(index*3,index*3+3));
     const relative=start.clone().sub(new Vector3(f.point.x,f.point.y,f.point.z));
     assert.ok(relative.dot(new Vector3(...f.right))>=ROAD_LIMIT+4);
     // The adjacent chunks share the deterministic seaward land profile.
     start.y+=16;
     const hit=new Raycaster(start,down).intersectObjects(old,true)[0];
     assert.ok(hit&&hit.point.y>=start.y-15.85,`foot at ${row.metres} m must terminate below the actual bank`);
     footSamples++;
    }
   }
   for(const chunk of old)chunk.traverse(m=>{if(m.isMesh&&m.userData.ownGeometry)m.geometry.dispose()});
  }
  assert.ok(groups>=8&&groups<=11);
  assert.ok(triangles>350&&triangles<700);
  assert.ok(footSamples>=40);
  assert.deepEqual(windwardCoastalParapet(4200,4320).faces,[],'keep the flight entrance clear');
 }finally{rock.dispose();}
});

test('paired bank frame keeps its old mesh, collision and attributes in Low and Endless',()=>{
 const kit=createSceneryKit(), list=[];
 try{
  const terrain=(quality,finite)=>{
   const root=kit.terrain('coastal',28,quality==='low',true,null,true,finite);
   list.push(root);assert.equal(root.children.length,1);return root.children[0].geometry;
  };
  const high=terrain('high',true), low=terrain('low',true), legacy=terrain('high',false);
  const finish=high.userData.coastalWindwardParapet;
  assert.ok(finish&&finish.triangles>0&&finish.triangles<=80);
  assert.equal(high.attributes.coastalRelief.count,high.attributes.position.count);
  assert.ok(high.attributes.coastalRelief.array.slice(finish.first).every(x=>x===0));
  assert.equal(low.userData.coastalWindwardParapet,undefined);
  assert.equal(legacy.userData.coastalWindwardParapet,undefined);
 }finally{for(const terrain of list)terrain.traverse(m=>{if(m.isMesh&&m.userData.ownGeometry)m.geometry.dispose()});kit.dispose();}
});

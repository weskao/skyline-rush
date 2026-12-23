import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSkyfallWorld} from '../src/courses/skyfall-world.ts';
import {SKYFALL_COURSE,getSkyfallEdgeLength,sampleSkyfallRoad} from '../src/courses/skyfall-archipelago.ts';

test('the final descent shows four off-course rock silhouettes in existing skyline batches',()=>{
  const routes=SKYFALL_COURSE.edges.flatMap(({id})=>{
    const length=getSkyfallEdgeLength(id);
    return Array.from({length:Math.ceil(length/8)+1},(_,i)=>sampleSkyfallRoad(id,Math.min(i*8,length)));
  });
  const rockName='Skyfall playable hanging island meshes', turfName='Skyfall playable island terraces';
  const matrices=new THREE.Matrix4(),p=new THREE.Vector3(),center=new THREE.Vector3();
  let localized=[];
  for(const quality of ['low','medium','high']){
    const world=createSkyfallWorld(new THREE.Scene(),quality);
    try{
      const result=[];
      for(const [chunk,s] of [[1,810],[3,1525]]){
        world.setFocus([{edgeId:'descent',localS:s}]);
        const group=world.group.getObjectByName('Skyfall streamed chunk descent:'+chunk);
        const rock=group.children.filter(n=>n.name===rockName);
        const turf=group.children.filter(n=>n.name===turfName);
        if(quality==='low'){
          assert.ok(!rock.length||rock[0].count===rock[0].userData.baseIslandCount);
          continue;
        }
        assert.equal(rock.length,1);
        assert.equal(turf.length,1);
        const {baseIslandCount,isletCount}=rock[0].userData;
        assert.equal(rock[0].count,baseIslandCount+2+isletCount);
        assert.equal(turf[0].count,rock[0].count);
        for(let i=baseIslandCount;i<rock[0].count;i++){
          turf[0].getMatrixAt(i,matrices);
          center.setFromMatrixPosition(matrices);
          let radius=0;
          for(const layer of [rock[0],turf[0]]){
            layer.getMatrixAt(i,matrices);
            const position=layer.geometry.getAttribute('position');
            for(let j=0;j<position.count;j++){
              p.fromBufferAttribute(position,j).applyMatrix4(matrices);
              radius=Math.max(radius,Math.hypot(p.x-center.x,p.z-center.z));
            }
          }
          assert.ok(routes.every(f=>Math.hypot(f.point.x-center.x,f.point.z-center.z)>radius+f.width/2+10),
            'rock and vines have clearance from every playable edge');
          if(i<baseIslandCount+2)result.push(center.toArray());
        }
      }
      if(quality==='medium')localized=result;
      if(quality==='high')assert.deepEqual(result,localized,'detail tiers share stable placements');
    }finally{world.dispose();}
  }
  assert.equal(localized.length,4);
});

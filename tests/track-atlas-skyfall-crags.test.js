import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { SKYFALL_COURSE, getSkyfallEdgeLength, sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';

const ROCK='Skyfall playable hanging island meshes', TURF='Skyfall playable island terraces';
const LEAST={approach:19,'a-ground':7,'b-ground':8,'midway-two':7,'c-ground':7,descent:6};

test('every long Skyfall ground section has off-road crags in its existing island batches',()=>{
  const routes=SKYFALL_COURSE.edges.flatMap(({id})=>{
    const length=getSkyfallEdgeLength(id);
    return Array.from({length:Math.ceil(length/8)+1},(_,i)=>sampleSkyfallRoad(id,Math.min(i*8,length)));
  });
  const tiers={};
  for(const quality of ['low','medium','high']){
    const world=createSkyfallWorld(new THREE.Scene(),quality), sites=tiers[quality]={};
    const m=new THREE.Matrix4(), p=new THREE.Vector3(), centre=new THREE.Vector3();
    try{
      for(const [edgeId,least] of Object.entries(LEAST)){
        const found=sites[edgeId]=new Set();
        for(let s=0;s<getSkyfallEdgeLength(edgeId);s+=420){
          world.setFocus([{edgeId,localS:s+1}]);
          const chunk=world.group.getObjectByName(`Skyfall streamed chunk ${edgeId}:${s/420}`);
          const rock=chunk.children.filter(n=>n.name===ROCK), turf=chunk.children.filter(n=>n.name===TURF);
          assert.equal(rock.length,turf.length);
          assert.ok(rock.length<=1,'crags never open a second rock draw');
          if(!rock.length)continue;
          const base=rock[0].userData.baseIslandCount, last=rock[0].userData.startTerraceIndex??rock[0].count;
          assert.equal(turf[0].count,rock[0].count,'every crag has its turf cap');
          for(let i=base;i<last;i++){
            assert.ok(base>0,`${edgeId}:${s/420} draws an island batch only for crags`);
            turf[0].getMatrixAt(i,m); centre.setFromMatrixPosition(m);
            let radius=0;
            for(const layer of [rock[0],turf[0]]){
              layer.getMatrixAt(i,m);
              const v=layer.geometry.getAttribute('position');
              for(let j=0;j<v.count;j++){
                p.fromBufferAttribute(v,j).applyMatrix4(m);
                radius=Math.max(radius,Math.hypot(p.x-centre.x,p.z-centre.z));
              }
            }
            const gap=Math.min(...routes.map(f=>Math.hypot(f.point.x-centre.x,f.point.z-centre.z)-f.width/2));
            assert.ok(gap>radius+10,`${edgeId}:${s/420} crag ${i} is ${(gap-radius).toFixed(1)} m from a road or flight line`);
            found.add(centre.toArray().map(n=>n.toFixed(2)).join());
          }
        }
        if(quality==='low')assert.equal(found.size,0);
        else assert.ok(found.size>=least,`${edgeId} has ${found.size} crags`);
      }
    }finally{world.dispose();}
  }
  for(const id of Object.keys(LEAST))assert.deepEqual([...tiers.high[id]],[...tiers.medium[id]],'tiers share placements');
});

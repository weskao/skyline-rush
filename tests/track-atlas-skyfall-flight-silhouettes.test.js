import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSkyfallWorld} from '../src/courses/skyfall-world.ts';
import {SKYFALL_COURSE,getSkyfallEdgeLength,sampleSkyfallRoad} from '../src/courses/skyfall-archipelago.ts';

test('each actual flight gap has readable side islands without obstructing any branch',()=>{
  const route=SKYFALL_COURSE.edges.flatMap(({id})=>{
    const len=getSkyfallEdgeLength(id);
    return Array.from({length:Math.ceil(len/8)+1},(_,i)=>sampleSkyfallRoad(id,Math.min(i*8,len)));
  });
  for(const [quality,count] of [['low',0],['medium',1],['high',2]]){
    const world=createSkyfallWorld(new THREE.Scene(),quality);
    try{
      const foci=['a-air','b-air','c-air'].map(edgeId=>({edgeId,localS:560}));
      world.setFocus(foci);
      for(const {edgeId} of foci){
        const chunk=world.group.getObjectByName('Skyfall streamed chunk '+edgeId+':1');
        assert.ok(chunk,'sample the actual aerial renderer, not a ground camera install');
        const rock=chunk.children.filter(m=>m.name==='Skyfall playable hanging island meshes');
        const turf=chunk.children.filter(m=>m.name==='Skyfall playable island terraces');
        assert.equal(rock.length,Number(count>0));
        assert.equal(turf.length,rock.length);
        if(count===0)continue;
        assert.equal(rock[0].count,count);assert.equal(turf[0].count,count);
        rock[0].geometry.computeBoundingBox();
        const cliff=rock[0].geometry.attributes.position;
        const brokenFoot=Array.from({length:cliff.count},(_,i)=>i).filter(i=>
          cliff.getY(i)>.66&&Math.hypot(cliff.getX(i),cliff.getZ(i))>.20);
        assert.ok(brokenFoot.length>=8,'the exposed lower rock is a broad broken base, not a pointed cone');

        const tx=new THREE.Matrix4(), cap=new THREE.Matrix4();
        for(let i=0;i<count;i++){
          rock[0].getMatrixAt(i,tx);turf[0].getMatrixAt(i,cap);
          const box=rock[0].geometry.boundingBox.clone().applyMatrix4(tx);
          assert.ok(Math.abs(cap.elements[13]-box.max.y)<.08,'natural green top sits on a solid side silhouette');
          assert.ok(box.max.y-box.min.y>=75,'the island reads at real chase-camera distance');
          // Test a conservative horizontal disk enclosing the transformed vertices of both
          // batches. Its convexity contains every face; unlike a rotated AABB corner,
          // the disk does not expand beyond the actual circumradius of the island.
          const center=new THREE.Vector3().setFromMatrixPosition(tx), p=new THREE.Vector3();
          let radius=0;
          for(const [mesh,matrix] of [[rock[0],tx],[turf[0],cap]]){
            const pos=mesh.geometry.attributes.position;
            for(let j=0;j<pos.count;j++){
              p.fromBufferAttribute(pos,j).applyMatrix4(matrix);
              radius=Math.max(radius,Math.hypot(p.x-center.x,p.z-center.z));
            }
          }
          for(const f of route){
            const d=Math.hypot(f.point.x-center.x,f.point.z-center.z);
            assert.ok(d>radius+f.width/2+10,edgeId+' side island leaves clearance for all road and flight edges');
          }
        }
      }
    }finally{world.dispose();}
  }
});

test('all streamed flight banks share their cliff geometry and free it once',()=>{
  const world=createSkyfallWorld(new THREE.Scene(),'high');
  const bank=id=>world.group.getObjectByName('Skyfall streamed chunk '+id+':1')
    .getObjectByName('Skyfall playable hanging island meshes');
  world.setFocus([{edgeId:'a-air',localS:560}]);
  const geom=bank('a-air').geometry;
  let freed=0;
  geom.addEventListener('dispose',()=>freed++);
  try{
    world.setFocus([{edgeId:'b-air',localS:560}]);
    assert.equal(bank('b-air').geometry,geom);
    world.setFocus([{edgeId:'c-air',localS:560}]);
    assert.equal(bank('c-air').geometry,geom);
    assert.equal(freed,0);
  }finally{world.dispose();}
  assert.equal(freed,1);
});

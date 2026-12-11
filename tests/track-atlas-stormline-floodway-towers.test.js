import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';

test('the whole flood channel stays open in front of the tower footings at both quality tiers',()=>{
  for(const quality of ['high','low']){
    const edge='flood-street',length=stormlineRoadLength(edge),spacing=quality==='low'?75:42;
    const chunk=createStormlineChunk(edge,0,length,sampleStormlineRoad,quality);
    try{
      const towers=chunk.group.getObjectByName('stormline:buildings:flood-street');
      const stations=Array.from({length:Math.ceil((length-spacing/2)/spacing)},(_,i)=>spacing/2+i*spacing);
      assert.equal(towers.count,stations.length,'retain the original tower count and single draw');
      const matrix=new Matrix4(), center=new Vector3(), scale=new Vector3();
      let left=0,right=0;
      for(const [i,station] of stations.entries()){
        const f=sampleStormlineRoad(edge,station);
        towers.getMatrixAt(i,matrix);
        center.setFromMatrixPosition(matrix); scale.setFromMatrixScale(matrix);
        const radial=(center.x-f.point[0])*f.right[0]+(center.z-f.point[2])*f.right[2];
        const half=(Math.abs(f.right[0])*scale.x+Math.abs(f.right[2])*scale.z)/2;
        if(radial<0) {
          left++;
          assert.ok(-radial-half>=67.9,`${quality} tower at ${station} m crowds the far channel bank`);
        } else {
          right++;
          assert.ok(radial>=51 && radial<=79.1,'leave original east-side skyline offsets alone');
        }
      }
      assert.ok(left>=7&&right>=7);
    } finally { chunk.dispose(); }
  }
});

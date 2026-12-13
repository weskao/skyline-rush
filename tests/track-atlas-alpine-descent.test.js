import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';
import { terrainHeight } from '../src/world-tour-terrain-profile.js';

test('the Alpine finish-course outer valley opens beyond an unchanged shoulder, not through the road',()=>{
  for(const station of [8560,8750,9250,9910,10080]){
    assert.equal(terrainHeight('alpine',station,1,16),-1);
    assert.ok(terrainHeight('alpine',station,1,39)<-8,'right side opens toward the descent valley');
    assert.ok(terrainHeight('alpine',station,-1,39)>12,'keep the opposing rocky hillside');
  }
  assert.ok(terrainHeight('alpine',8360,1,39)>10,'leave the preceding corridor untouched');
});

test('the descent parapet stays on the valley side in the original terrain batch and joins across chunks',()=>{
  const kit=createSceneryKit(), station=8640, f=trackFrame('alpine',station,true);
  const origin=new Vector3(f.point.x,f.point.y,f.point.z), forward=new Vector3(...f.forward), right=new Vector3(...f.right), up=new Vector3(...f.up);
  try{
    for(const low of [true,false]){
      const stock=(low?7:11)*4;
      const rows=[71,72].map(chunk=>{
        const terrain=kit.terrain('alpine',chunk,low,false,null,false,false);
        try{
          assert.equal(terrain.children.length,2,'no new per-chunk draw');
          const [inside,outside]=terrain.children;
          assert.equal(inside.geometry.attributes.position.count,stock);
          const {position,color}=outside.geometry.attributes;
          assert.equal(position.count,color.count);
          assert.ok(position.count>stock,'the existing valley terrain mesh should carry stone parapet blocks');
          assert.ok(outside.geometry.index.count/3<420,'retain a low triangle budget');
          const seam=[], heights=[];
          const v=new Vector3();
          for(let i=stock;i<position.count;i++){
            v.fromBufferAttribute(position,i).sub(origin);
            if(Math.abs(v.dot(forward))>.006)continue;
            assert.ok(v.dot(right)>16.2&&v.dot(right)<19,'preserve full road and shoulder clearance');
            seam.push(v.toArray().map(n=>n.toFixed(4)).join(','));
            heights.push(v.dot(up));
          }
          assert.ok(Math.max(...heights)>.55&&Math.max(...heights)<1.10,'cap looks like a low parapet above the road, not a dark gutter');
          assert.ok(Math.min(...heights)<-1.10,'stone faces start below the valley lip');
          return [...new Set(seam)].sort();
        }finally{for(const {geometry} of terrain.children)geometry.dispose();}
      });
      assert.ok(rows[0].length>=4,'an actual stone block crosses the stream join');
      assert.deepEqual(rows[0],rows[1]);
    }
  } finally {kit.dispose();}
});

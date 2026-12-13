import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {trackFrame} from '../src/track-paths.ts';
import {COASTAL_SEA_LEVEL} from '../src/coastal-waterline.ts';

test('Sheltered Bay terrain connects its existing offshore lip to the sea and leaves the usable route intact',()=>{
  const kit=createSceneryKit();
  const make=(chunk,low=false,finite=true)=>kit.terrain('coastal',chunk,low,true,null,true,finite);
  const groups=[make(69),make(70),make(70,false,false),make(70,true,true),make(58),make(86)];
  const geometries=groups.map(g=>g.children[0].geometry);
  try{
    const [prev,now,old,low]=geometries;
    const cliff=now.userData.coastalBayBluff;
    assert.ok(cliff,'the outer bank near 8.400 km must not end above the water');
    assert.equal(groups[1].children.length,1,'the foot is part of the same opaque terrain draw');
    assert.ok(!groups[1].children[0].material.transparent);
    assert.equal(old.userData.coastalBayBluff,undefined);
    assert.equal(low.userData.coastalBayBluff,undefined);
    for(const attr of ['position','normal','color'])
      assert.deepEqual(now.attributes[attr].array.slice(0,old.attributes[attr].array.length),old.attributes[attr].array);
    assert.deepEqual(now.index.array.slice(0,old.index.count),old.index.array);
    const {first,rows}=cliff, positions=now.attributes.position;
    const point=(g,i)=>new Vector3().fromBufferAttribute(g.attributes.position,i);
    const source=old.attributes.position.count/2, seam=prev.userData.coastalBayBluff;
    assert.equal(positions.count,first+rows*3);
    assert.equal(now.attributes.coastalPathSite.count,positions.count);
    assert.equal(now.index.count-cliff.startIndex,12*(rows-1));
    for(let r=0;r<rows;r++){
      const start=first+r*3, lip=point(now,start), middle=point(now,start+1), toe=point(now,start+2);
      assert.deepEqual(lip,point(now,source+r*4+3),'top fits the original outer bank vertex exactly');
      const frame=trackFrame('coastal',8400+r*120/(rows-1),true);
      const origin=new Vector3(frame.point.x,frame.point.y,frame.point.z), right=new Vector3(...frame.right);
      assert.ok([lip,middle,toe].every(v=>v.clone().sub(origin).dot(right)>88),'the foot is far outside the road');
      assert.ok(middle.y<lip.y&&middle.y>toe.y);
      assert.ok(toe.y<COASTAL_SEA_LEVEL-.15,'the active base reaches submerged rock');
      for(let i=start;i<start+3;i++){
        const sites=now.attributes.coastalPathSite;
        assert.equal(sites.getX(i),0,'the rock never receives path tint or grass motion');
        assert.equal(sites.getY(i),120+(i-start)*.5,'unique stone finish coordinates follow lip, middle and wet toe');
      }
    }
    for(let k=0;k<3;k++)
      assert.ok(point(prev,seam.first+(seam.rows-1)*3+k).distanceTo(point(now,first+k))<.001,
        'adjacent streamed sections meet at their shared stations');
    for(const g of geometries.slice(4)) assert.ok(g.userData.coastalBayBluff,'both sides of the bay have a continuous toe');
  }finally{
    for(const g of geometries)g.dispose();
    kit.dispose();
  }
});

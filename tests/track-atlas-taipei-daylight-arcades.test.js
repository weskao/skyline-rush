import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { detailPlan, roadObstacles } from '../src/world-tour-scene.js';
import { createSceneryKit, isSolidProp, terrainHeight } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';
import { withoutStreetTrees } from './helpers/taipei-street-trees.js';

const chosen = item => item.distance >= 3780 && item.distance < 4380 &&
  Math.round(item.distance)!==4277 &&
  ['shop','arcade'].includes(item.kind) && !isSolidProp(item);

test('the daylight blocks after the underpass extend the same inward-facing arcades on both kerbs without adding slots',()=>{
  const kit=createSceneryKit(), obstacles=roadObstacles('taipei');
  try{
    for (const [quality,count] of [['medium',8],['high',11]]) {
      const found=[];
      for(let chunk=31;chunk<=37;chunk++){
        const before=detailPlan('taipei',chunk,quality,true,false);
        const after=detailPlan('taipei',chunk,quality,true,true);
        assert.deepEqual(withoutStreetTrees(after,before),before.map(item=>chosen(item)?{...item,kind:'heritage-arcade'}:item));
        assert.deepEqual(detailPlan('taipei',chunk,'low',true,true),detailPlan('taipei',chunk,'low',true,false));
        found.push(...after.filter(item=>item.kind==='heritage-arcade'));
      }
      assert.equal(found.length,count);
      assert.deepEqual([...new Set(found.map(item=>item.side))].sort(),[-1,1]);
      for (const item of found) {
        const frame=trackFrame('taipei',item.distance,true);
        const right=new Vector3(...frame.right);
        const facade=kit.place(kit.build('taipei',item.kind,item.size),'taipei',item.distance,item.side*item.offset,
          terrainHeight('taipei',item.distance,item.side,item.offset),true);
        facade.updateMatrixWorld(true);
        assert.ok(new Vector3(1,0,0).applyQuaternion(facade.quaternion).dot(right)*item.side<-.99);
        const mesh=facade.children[0], pos=mesh.geometry.attributes.position;
        const roadCentre=new Vector3(frame.point.x,frame.point.y,frame.point.z);
        for(let j=0;j<pos.count;j++){
          const local=new Vector3().fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld).sub(roadCentre);
          assert.ok(local.dot(right)*item.side > 15.7,'arcades stay off the roadway and cycle of props');
        }
      }
    }
    assert.equal(roadObstacles('taipei'),obstacles);
  }finally{kit.dispose();}
});

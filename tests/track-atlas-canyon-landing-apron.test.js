import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Scene,Vector3} from 'three';
import {createClassicTrackScenery} from '../src/classic-track-scenery.ts';
import {classicRoadRoute} from '../src/classic-road-routes.ts';

test('the bridge landing opens into layered valley-side rock shelves, preserving fixed tiers and lanes',()=>{
  const kit=createClassicTrackScenery(new Scene()),route=classicRoadRoute('canyon');
  const group=kit.groups.canyon,matrix=new Matrix4();
  function at(s,q,finite=true){
    kit.update('canyon',route,s,'low',finite);
    kit.update('canyon',route,s,q,finite);
    return group.children.slice(0,3).map(mesh=>{
      mesh.getMatrixAt(2,matrix);return matrix.clone();
    });
  }
  try{
    for(const s of [4260,4380,4500,4620,4740,4860,4980,5100]){
      const high=at(s,'high'),mid=at(s,'medium'),low=at(s,'low');
      assert.deepEqual(high.map(m=>m.toArray()),mid.map(m=>m.toArray()),'the mountain silhouette is stable across the authored tiers');
      assert.notDeepEqual(high[0].toArray(),low[0].toArray(),'the route should reveal a stepped shelf instead of a stock tall pillar');
      const [x,z]=route.point(s,0), [rx,rz]=route.point(s,1);
      const lateral=(high[0].elements[12]-x)*(rx-x)+(high[0].elements[14]-z)*(rz-z);
      assert.ok(lateral>=67,'right shelf is outward and leaves the road and valley open');
      assert.ok(high[0].elements[5]<16,'outboard shelf sits below the current tall pillars');
      for(const [i,m] of high.entries()){
        const g=group.children[i].geometry;g.computeBoundingBox();
        const box=new Box3().copy(g.boundingBox).applyMatrix4(m);
        for(const offset of [-36,-18,0,18,36]){
          const [x,z]=route.point(s+offset);
          const point=new Vector3(x,box.getCenter(new Vector3()).y,z);
          assert.ok(box.distanceToPoint(point)>18,'clear road and shoulder over the entire rock length');
        }
      }
      assert.deepEqual(at(s,'high',false).map(m=>m.toArray()),low.map(m=>m.toArray()));
    }
    for(const s of [3660,3840,4140,4200,5160,5220,6000]){
      assert.deepEqual(at(s,'high').map(m=>m.toArray()),at(s,'low').map(m=>m.toArray()),'bridge, original shortcut and outer windows stay put');
    }
  }finally{kit.dispose();}
});

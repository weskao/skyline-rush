import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Raycaster} from 'three';
import {detailPlan,landmarkSafePlan,roadObstacles} from '../src/world-tour-scene.js';
import {createSceneryKit,isSolidProp} from '../src/world-tour-scenery.js';
import { withoutStreetTrees } from './helpers/taipei-street-trees.js';

test('the city gate west verge keeps its authored slots but uses inward-facing recessed stone arcades',()=>{
  const obstacles=roadObstacles('taipei'),kit=createSceneryKit();
  const replace=i=>i.side===-1&&i.distance>=1820&&i.distance<2700&&['arcade','shop'].includes(i.kind)&&!isSolidProp(i);
  let found=0;
  try{
    for(let c=14;c<=22;c++){
      const base=landmarkSafePlan('taipei',c,false,true);
      const expected=base.map(i=>replace(i)?{...i,kind:'heritage-arcade'}:i);
      const high=detailPlan('taipei',c,'high',true,true);
      found+=base.filter(replace).length;
      assert.deepEqual(withoutStreetTrees(high,base),expected);
      assert.ok(high.filter(i=>i.kind==='heritage-arcade').every(i=>!isSolidProp(i)));
      assert.deepEqual(detailPlan('taipei',c,'low',true,true),detailPlan('taipei',c,'low',true,false));
      assert.deepEqual(detailPlan('taipei',c,'high',true,false),base);
      const medium=detailPlan('taipei',c,'medium',true,false);
      assert.deepEqual(withoutStreetTrees(detailPlan('taipei',c,'medium',true,true),medium),medium
        .map(i=>replace(i)?{...i,kind:'heritage-arcade'}:i));
    }
    assert.equal(found,9);
    assert.equal(roadObstacles('taipei'),obstacles);
    const facade=kit.build('taipei','heritage-arcade'), next=kit.build('taipei','heritage-arcade');
    const one=facade.children[0];
    assert.equal(facade.children.length,1);
    assert.ok(one.material.vertexColors&&!one.material.transparent);
    assert.equal(one.geometry,next.children[0].geometry);
    one.geometry.computeBoundingBox();
    assert.ok(one.geometry.boundingBox.max.x<8.6);
    // Facing the road at +X, the passage wall is behind the pier line.
    const distance=(y,z)=>new Raycaster(new Vector3(20,y,z),new Vector3(-1,0,0),0,44)
      .intersectObject(facade,true)[0].distance;
    assert.ok(distance(2,0)>distance(2,3)+1.8);
    assert.ok(distance(12,0)<distance(2,0));
  }finally{kit.dispose();}
});

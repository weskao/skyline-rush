import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {classicRoadRoute} from '../src/classic-road-routes.ts';
import {auroraChevronPlacements,createAuroraChevronGeometry} from '../src/aurora-chevrons.ts';
import {createAuroraEscarpment} from '../src/aurora-escarpment.ts';

test('Aurora bend signs point with each visible curve and stand outside the shoulder',()=>{
  const route=classicRoadRoute('aurora'), signs=auroraChevronPlacements(route);
  assert.equal(signs.length,12);
  assert.deepEqual(signs.slice(-3).map(s=>s.metres),[3340,3396,3458]);
  assert.deepEqual(signs.map(s=>s.turn),[-1,-1,-1,1,1,1,1,1,1,1,1,1]);
  for(const s of signs){
    const [x,z]=route.point(s.metres), [a,b]=route.point(s.metres,1);
    assert.ok(s.turn*((s.x-x)*(a-x)+(s.z-z)*(b-z))<-14);
    assert.equal(s.y,route.elevation(s.metres));
  }
  for(const turn of [-1,1]){
    const geo=createAuroraChevronGeometry(turn);
    assert.ok(geo.index.count/3<=48,'three 2D arrows and three opaque box pieces');
    assert.equal(geo.getAttribute('color').count,geo.getAttribute('position').count);
    geo.dispose();
  }
});

test('Only the visible S-bend section renders the signs as one depth-writing mesh',()=>{
  const scene=new Scene(), route=classicRoadRoute('aurora'), scenery=createAuroraEscarpment(scene);
  try {
    scenery.update(route,400,'high');
    assert.equal(scene.getObjectByName('Aurora outer-curve chevrons'),undefined);
    scenery.update(route,2700,'high');
    const signs=scene.getObjectByName('Aurora outer-curve chevrons');
    assert.ok(signs?.visible&&!signs.material.transparent&&signs.material.depthWrite);
    const geo=signs.geometry;
    scenery.update(route,2740,'medium');
    assert.equal(signs.geometry,geo);
    scenery.update(route,3300,'high');
    const completeCount=geo.index.count;
    assert.equal(geo.drawRange.count,completeCount);
    scenery.update(route,3300,'low');
    assert.equal(geo.drawRange.count,completeCount - 3*48*3,'Low retains the original nine panels');
    assert.equal(signs.geometry,geo,'switching tiers reuses the same single mesh');
    scenery.update(route,3300,'medium');
    assert.equal(geo.drawRange.count,completeCount,'returning to Medium restores existing preview');
    scenery.update(route,4150,'high');
    assert.equal(signs.visible,false);
    scenery.dispose();
    assert.equal(signs.parent,null);
  }finally{scenery.dispose();}
});

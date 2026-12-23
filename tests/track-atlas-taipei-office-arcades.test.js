import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { detailPlan, roadObstacles } from '../src/world-tour-scene.js';
import { createSceneryKit, isSolidProp } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';
import { withoutStreetTrees } from './helpers/taipei-street-trees.js';

test('east office-front blocks reuse stone arcades without adding slots or modifying collision obstacles',()=>{
  const before=roadObstacles('taipei');
  const replace=p=>p.side===1 && p.distance>=1010 && p.distance<1660 &&
    ['shop','arcade'].includes(p.kind) && !isSolidProp(p);
  const replaced={medium:0,high:0};
  for(let c=7;c<=14;c++){
    for(const q of ['medium','high']){
      const base=detailPlan('taipei',c,q,true,false);
      const detailed=detailPlan('taipei',c,q,true,true);
      const expected=base.map(it=>replace(it)?{...it,kind:'heritage-arcade'}:it);
      assert.deepEqual(withoutStreetTrees(detailed,base),expected);
      const selected=detailed.filter(it=>it.kind==='heritage-arcade');
      assert.ok(selected.every(it=>!isSolidProp(it)));
      replaced[q]+=selected.length;
    }
    assert.deepEqual(detailPlan('taipei',c,'low',true,true),detailPlan('taipei',c,'low',true,false));
  }
  assert.deepEqual(replaced,{medium:8,high:10});
  assert.equal(roadObstacles('taipei'),before);
});

test('the shared arches face traffic from either kerb after route placement',()=>{
  const kit=createSceneryKit();
  try {
    const right=new Vector3(...trackFrame('taipei',1120,true).right);
    const west=kit.place(kit.build('taipei','heritage-arcade'),'taipei',1120,-34);
    const east=kit.place(kit.build('taipei','heritage-arcade'),'taipei',1120,34);
    assert.equal(west.children[0].geometry,east.children[0].geometry);
    assert.ok(new Vector3(1,0,0).applyQuaternion(west.quaternion).dot(right)>.99);
    assert.ok(new Vector3(1,0,0).applyQuaternion(east.quaternion).dot(right)<-.99);
  } finally {kit.dispose();}
});

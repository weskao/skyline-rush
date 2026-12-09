import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {sceneryPlan,createSceneryKit,isSolidProp} from '../src/world-tour-scenery.js';
import {roadObstacles,detailPlan} from '../src/world-tour-scene.js';

test('the Taipei market adds low, linked lantern stalls to existing non-solid roadside slots',()=>{
  const kit=createSceneryKit();
  try{
    const frames=Array.from({length:13},(_,n)=>44+n);
    const slots=frames.flatMap(index=>sceneryPlan('taipei',index).filter(x=>x.kind==='market-stall'&&x.distance>=5330));
    assert.ok(slots.length>=8&&slots.length<=20);
    assert.ok(slots.some(x=>x.side<0) && slots.some(x=>x.side>0));
    assert.ok(slots.every(x=>x.distance>=5330&&x.distance<6580&&x.slot<=1&&!isSolidProp(x)));
    assert.equal(frames.flatMap(index=>detailPlan('taipei',index,'low')).filter(x=>x.kind==='market-stall'&&x.distance>=5330).length,slots.length);
    assert.equal(roadObstacles('taipei').length,41);
    const a=kit.build('taipei','market-stall'), b=kit.build('taipei','market-stall');
    assert.ok(a.children.length===1&&b.children.length===1);
    assert.equal(a.children[0].geometry,b.children[0].geometry);
    assert.equal(a.children[0].material,b.children[0].material);
    assert.ok(a.children[0].geometry.attributes.color.count>100);
    assert.ok(a.children[0].material.depthWrite&&!a.children[0].material.transparent);
    const size=new Box3().setFromObject(a);
    assert.ok(size.min.y>=-.01&&size.max.y<7);
    assert.ok(size.max.x-size.min.x<12);
  }finally{kit.dispose();}
});

test('Taipei shares weathered canopy and warm paper lantern tones on its original stall mesh',()=>{
  const kit=createSceneryKit();
  try{
    const mesh=kit.build('taipei','market-stall').children[0], g=mesh.geometry;
    assert.equal(g.attributes.position.count,888);
    assert.equal(g.index.count,1968);
    assert.equal(g.attributes.uv,undefined);
    assert.equal(mesh.material.customProgramCacheKey(),'taipei-market-stall-lantern-v1');
    const color=g.attributes.color;
    // Existing first canopy: road-side edge, roof ridge and underside.
    assert.ok(color.getX(128)>color.getX(129)*1.1, 'weathered eave reads brighter than the ridge');
    assert.ok(color.getX(128)>color.getX(132)*1.5, 'dark canvas underside');
    assert.ok(color.getY(144)>color.getY(146)*1.5, 'muted warm binding at the valance edge');
    // Existing first lathe ring: cap, lower belly, and adjacent panel.
    assert.ok(color.getY(194)>color.getY(192)*2, 'paper belly is gold and the cap stays red');
    assert.ok(color.getX(194)>.95 && color.getZ(194)<.15, 'only paper belly reaches the old amber emission threshold');
    assert.ok(color.getY(194)>color.getY(200)*1.1, 'subtle ribs use existing lathe vertices');
    assert.equal(color.getY(194),color.getY(242), 'lantern wrap closes without color discontinuity');
  }finally{kit.dispose();}
});

test('lantern stalls already appear in the temple approach and stay in the original furniture slots',()=>{
 const windows=Array.from({length:5},(_,i)=>40+i);
 const candidates=windows.flatMap(i=>detailPlan('taipei',i,'high')).filter(i=>i.kind==='market-stall'&&i.distance<5330);
 assert.ok(candidates.length>=3&&candidates.length<=8,'temple approach has several warm lantern stands before the existing late market');
 assert.ok(candidates.every(i=>i.distance>=4900 && i.slot<=1 && !isSolidProp(i)));
 assert.equal(roadObstacles('taipei').length,41);
});

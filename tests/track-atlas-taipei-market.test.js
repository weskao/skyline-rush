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

test('temple-approach stalls preserve both rows and turn only intended finite slots into market fixtures',()=>{
 const windows=Array.from({length:5},(_,i)=>40+i);
 const collect=(quality,finite)=>windows.flatMap(i=>detailPlan('taipei',i,quality,false,finite))
   .filter(i=>i.kind==='market-stall'&&i.distance<5330);
 const original=collect('high',false), finite=collect('high',true);
 assert.equal(original.length,6,'keep the original six right-side stalls');
 const entrances=new Set([5176,5293]);
 assert.deepEqual(finite.filter(i=>i.slot<=1&&!entrances.has(Math.round(i.distance))),original);
 assert.deepEqual(finite.filter(i=>i.slot<=1&&entrances.has(Math.round(i.distance))).map(i=>Math.round(i.distance)),[5176,5293]);
 assert.deepEqual(finite.filter(i=>i.slot>1&&i.side===-1).map(i=>Math.round(i.distance)),[5014,5115,5136]);
 assert.deepEqual(finite.filter(i=>i.slot>1&&i.side===1).map(i=>Math.round(i.distance)),[5021,5118,5233]);
 assert.ok(finite.every(i=>i.distance>=4900&&!isSolidProp(i)));
 assert.deepEqual(collect('low',true),collect('low',false));
 assert.equal(roadObstacles('taipei').length,41);
});

test('two frontages in front of the Taipei temple keep their slots but stop screening the swept roof',()=>{
 const candidates=[{chunk:41,from:5010,to:5020,former:'arcade'}, {chunk:42,from:5110,to:5120,former:'shop'}];
 for (const {chunk,from,to,former} of candidates){
  const select=x=>x.side===-1&&x.distance>=from&&x.distance<to;
  const [finite]=detailPlan('taipei',chunk,'high',true,true).filter(select);
  const [endless]=detailPlan('taipei',chunk,'high',true,false).filter(select);
  assert.equal(finite.kind,'market-stall','keep the frontage active below the temple roof');
  assert.equal(endless.kind,former,'endless keeps the old frontage');
  assert.deepEqual({...finite,kind:former},endless,'same position, size and density');
  assert.equal(isSolidProp(finite),false);
  assert.equal(isSolidProp(endless),false);
 }
 assert.equal(roadObstacles('taipei').length,41);
});

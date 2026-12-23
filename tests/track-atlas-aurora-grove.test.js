import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Raycaster, Scene, Vector3 } from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { auroraFirCompanions } from '../src/aurora-forest-bands.ts';

const newFirs = [2293, 2356, 2536, 2608, 2635, 2815, 2887];
test('the new S-bend shoulder firs root into visible rock without adding a scene batch', () => {
  const scene = new Scene(), route = classicRoadRoute('aurora');
  const terrain = createAuroraEscarpment(scene), scenery = createClassicTrackScenery(scene);
  try {
    const all = auroraFirCompanions(1980, 3360, 'high');
    assert.deepEqual(all.filter(tree => newFirs.includes(tree.station)).map(tree => tree.station).sort((a,b)=>a-b), newFirs);
    assert.equal(auroraFirCompanions(1980, 3360, 'low').length, 0);
    scenery.update('aurora',route,2100,'high',true);
    const [needles,trunks,snow] = scenery.groups.aurora.children;
    assert.equal(scenery.groups.aurora.children.length,4);
    assert.equal(needles.count,snow.count);
    assert.equal(needles.count,trunks.count);
    for (const [index,spec] of all.entries()) {
      if (!newFirs.includes(spec.station)) continue;
      terrain.update(route,spec.station,'high');
      scene.updateMatrixWorld(true);
      const cliff=scene.getObjectByName('Aurora snow-layered escarpment');
      const [originX,originZ]=route.point(spec.station);
      const matrix=new Matrix4();
      trunks.getMatrixAt(24+index,matrix);
      const {x,y,z}=new Vector3().setFromMatrixPosition(matrix);
      let min=Infinity;
      const local=[new Vector3(.3,0,0),new Vector3(-.3,0,0),new Vector3(0,0,.3),new Vector3(0,0,-.3),new Vector3()];
      for(const delta of local) {
        const ray=new Raycaster(new Vector3(x-originX,55,z-originZ).add(delta),new Vector3(0,-1,0));
        const hit=ray.intersectObject(cliff,false)[0];
        assert.ok(hit, 'all sampled roots have opaque hillside below them');
        min=Math.min(min,hit.point.y);
      }
      const bottom=y-route.elevation(spec.station)-spec.trunkHeight/2;
      // The 2293 m footing was lowered by 0.216 m to seat its outer downhill
      // edge (covered at ±0.46 m in the forest test); these are inner probes.
      const expectedInnerDepth = spec.station === 2293 ? .356 : .14;
      assert.ok(Math.abs(min - bottom - expectedInnerDepth) < .02,
        `inner root probes at ${spec.station} m should be seated near ${expectedInnerDepth} m`);
      assert.ok(Math.abs(spec.lane)-spec.radius>=27, 'branch silhouettes stay outside the driving and guardrail envelope');
    }
  } finally { terrain.dispose(); scenery.dispose(); }
});

test('the upper S-bend fir belt stays seated on both opaque snow shoulders', () => {
  const scene=new Scene(), route=classicRoadRoute('aurora'), terrain=createAuroraEscarpment(scene);
  const scenery=createClassicTrackScenery(scene), matrix=new Matrix4();
  const newStations=[3079,3101,3145,3211,3255,3299,3343,3387,3431,3497,3563,3651,3717,3783,3849,3380,3450,3630,3440,3510,3695];
  const layers=scenery.groups.aurora.children;
  try {
    const priorWindow=auroraFirCompanions(2880,4260,'high');
    const added=priorWindow.filter(({station})=>newStations.includes(station));
    assert.deepEqual(added.map(({station})=>station),newStations);
    assert.ok(added.filter(({lane})=>lane<0).length>=6);
    assert.ok(added.filter(({lane})=>lane>0).length>=6);
    assert.equal(auroraFirCompanions(2880,4260,'low').length,0);
    const mid=auroraFirCompanions(2880,3780,'medium').filter(({station})=>newStations.includes(station));
    assert.ok(mid.length>=5&&mid.length<added.length);
    assert.ok(mid.some(({lane})=>lane<0)&&mid.some(({lane})=>lane>0));
    scenery.update('aurora',route,3000,'high',true);
    const [needles,trunks,snow]=layers;
    assert.deepEqual(layers.map(layer=>layer.count),[24+priorWindow.length,24+priorWindow.length,24+priorWindow.length,24]);
    for(const spec of added){
      const {station,lane,trunkHeight,trunkWidth,radius}=spec, index=24+priorWindow.indexOf(spec);
      terrain.update(route,station,'high');scene.updateMatrixWorld(true);
      const cliff=scene.getObjectByName('Aurora snow-layered escarpment'), [ox,oz]=route.point(station);
      trunks.getMatrixAt(index,matrix);
      const {x,y,z}=new Vector3().setFromMatrixPosition(matrix), measured=route.point(station,lane);
      assert.ok(Math.hypot(x-measured[0],z-measured[1])<.002);
      const root=y-route.elevation(station)-trunkHeight/2;
      const depths=Array.from({length:17},(_,i)=>{
        const theta=i*Math.PI/8, r=i===16?0:.23*trunkWidth;
        const ray=new Raycaster(new Vector3(x-ox+r*Math.cos(theta),80,z-oz+r*Math.sin(theta)),new Vector3(0,-1,0));
        const hit=ray.intersectObject(cliff,false)[0];
        assert.ok(hit,`ground supports the root at ${station}m`);
        return hit.point.y-root;
      });
      assert.ok(Math.min(...depths)>.09&&Math.max(...depths)<1.48,`root seated at ${station}m`);
      assert.ok(Math.abs(lane)-radius>=29,'the crown stays behind the shoulder and signs');
      needles.getMatrixAt(index,matrix);
      const former=[...matrix.elements];
      snow.getMatrixAt(index,matrix);
      assert.deepEqual(matrix.elements,former);
    }
    scenery.update('aurora',route,3000,'high',false);
    assert.deepEqual(layers.map(layer=>layer.count),[24,24,24,24], 'Endless keeps existing fir silhouettes');
  } finally { terrain.dispose(); scenery.dispose(); }
});


test('the back row of the S-bend makes a continuous forest without new draw batches or free-floating trunks',()=>{
  const stations=[3204,3281,3338,3357,3412,3466,3592,3629,3667,3686,3705,3743];
  const scene=new Scene(), route=classicRoadRoute('aurora'), terrain=createAuroraEscarpment(scene);
  const scenery=createClassicTrackScenery(scene), matrix=new Matrix4();
  try{
    const window=auroraFirCompanions(2880,4260,'high');
    const back=window.filter(x=>stations.includes(x.station));
    assert.deepEqual(back.map(x=>x.station),stations,'include the measured backside trees in a regular race window');
    assert.equal(auroraFirCompanions(2880,4260,'low').length,0);
    const mid=auroraFirCompanions(2880,3780,'medium').filter(x=>stations.includes(x.station));
    assert.ok(mid.length>=4&&mid.length<back.length);
    const root=scenery.groups.aurora;scenery.update('aurora',route,3000,'high',true);
    assert.equal(root.children.length,4);
    const [needle,trunk,snow]=root.children;
    assert.equal(needle.count,24+window.length);
    assert.equal(trunk.count,needle.count);assert.equal(snow.count,needle.count);
    const referenceRoots=window.filter(x=>!stations.includes(x.station)).map(x=>[...route.point(x.station,x.lane),x.radius]);
    for(const x of back){
      terrain.update(route,x.station,'high');scene.updateMatrixWorld(true);
      const [ox,oz]=route.point(x.station), rock=scene.getObjectByName('Aurora snow-layered escarpment');
      const [px,pz]=route.point(x.station,x.lane), index=24+window.indexOf(x);
      trunk.getMatrixAt(index,matrix);
      const base=new Vector3().setFromMatrixPosition(matrix),h=base.y-route.elevation(x.station)-x.trunkHeight/2;
      assert.ok(Math.hypot(px-base.x,pz-base.z)<.002);
      assert.ok(Math.abs(x.lane)-x.radius>=37,'back row stays clear of the visible roadway');
      assert.ok(referenceRoots.every(([tx,tz,r])=>Math.hypot(px-tx,pz-tz)>r+x.radius+4.5));
      for(let i=0;i<17;i++){
        const a=i*Math.PI/8, rim=i===16?0:.23*x.trunkWidth;
        const ray=new Raycaster(new Vector3(px-ox+rim*Math.cos(a),85,pz-oz+rim*Math.sin(a)),new Vector3(0,-1,0));
        const hit=ray.intersectObject(rock,false)[0];
        assert.ok(hit&&hit.point.y-h>.10&&hit.point.y-h<1.30,`firmly seated trunk at ${x.station} m`);
      }
    }
  }finally{terrain.dispose();scenery.dispose();}
});


test('late switchback firs occupy the existing snowy ridges and never widen the visible instancing bands',()=>{
  const route=classicRoadRoute('aurora'),scene=new Scene(),terrain=createAuroraEscarpment(scene);
  const kit=createClassicTrackScenery(scene),matrix=new Matrix4();
  try{
    const trees=auroraFirCompanions(7560,8940,'high');
    const firstWindow=auroraFirCompanions(7260,8640,'high');
    const old=[7522,7588,7746,7783,7830];
    const newRidges=[7328,7445,7484,7627,7718,7731,7770,7809,7874,7913,8043];
    assert.deepEqual(firstWindow.map(x=>x.station),[...old,...newRidges]);
    assert.ok(auroraFirCompanions(7440,8340,'medium').length>=2);
    assert.deepEqual(auroraFirCompanions(7440,8820,'low'),[]);
    // Update at a fixed ring window that includes every late-ridge tree.
    kit.update('aurora',route,7380,'high',true);
    const layers=kit.groups.aurora.children,[leaves,trunks,snow]=layers;
    assert.deepEqual(layers.map(l=>l.count),[40,40,40,24]);
    assert.equal(leaves.instanceMatrix.count,103,'one allocation holds the densest window (the 1.980 km bends)');
    for(const [i,t] of firstWindow.entries()){
      terrain.update(route,t.station,'high');scene.updateMatrixWorld(true);
      const rock=scene.getObjectByName('Aurora snow-layered escarpment'),[ox,oz]=route.point(t.station);
      const [px,pz]=route.point(t.station,t.lane);
      trunks.getMatrixAt(24+i,matrix);const v=new Vector3().setFromMatrixPosition(matrix);
      const foot=v.y-route.elevation(t.station)-t.trunkHeight/2;
      assert.ok(Math.hypot(px-v.x,pz-v.z)<.002 && Math.abs(t.lane)-t.radius>=(old.includes(t.station)?39:34));
      for(let j=0;j<17;j++){
        const a=j*Math.PI/8,r=j===16?0:.23*t.trunkWidth;
        const ray=new Raycaster(new Vector3(px-ox+r*Math.cos(a),85,pz-oz+r*Math.sin(a)),new Vector3(0,-1,0));
        const hit=ray.intersectObject(rock,false)[0];
        assert.ok(hit && hit.point.y-foot>.1 && hit.point.y-foot<1.2,`seat late fir ${t.station}m on real snow`);
      }
      leaves.getMatrixAt(24+i,matrix);const a=[...matrix.elements];
      snow.getMatrixAt(24+i,matrix);assert.deepEqual(matrix.elements,a);
    }
    assert.deepEqual(trees.map(x=>x.station),[...old.filter(m=>m>=7560),...newRidges.filter(m=>m>=7560)]);
    kit.update('aurora',route,7560,'high',false);
    assert.deepEqual(layers.map(l=>l.count),[24,24,24,24]);
  }finally{terrain.dispose();kit.dispose();}
});

test('three near-bend firs use opaque snow footings and the existing instanced forest',()=>{
 const route=classicRoadRoute('aurora'),scene=new Scene(),terrain=createAuroraEscarpment(scene);
 const kit=createClassicTrackScenery(scene),matrix=new Matrix4();
 try{
  const added=[3330,3671,3736];
  const all=auroraFirCompanions(2880,4260,'high');
  assert.deepEqual(all.filter(t=>added.includes(t.station)).map(t=>[t.station,t.lane]),[[3330,-35],[3671,-37],[3736,38]]);
  assert.deepEqual(auroraFirCompanions(2880,4260,'low'),[]);
  assert.deepEqual(auroraFirCompanions(2880,3780,'medium').filter(t=>added.includes(t.station)).map(t=>t.station),[3671]);
  kit.update('aurora',route,3000,'high',true);
  const pieces=kit.groups.aurora.children;
  assert.deepEqual(pieces.map(p=>p.count),[24+all.length,24+all.length,24+all.length,24]);
  for(const t of all.filter(t=>added.includes(t.station))){
   const {station,lane,trunkWidth,trunkHeight}=t;
   assert.ok(Math.abs(lane)-t.radius>=29,'the branches remain beyond the road and signs');
   terrain.update(route,station,'high'); scene.updateMatrixWorld(true);
   const cliff=scene.getObjectByName('Aurora snow-layered escarpment'),[ox,oz]=route.point(station);
   pieces[1].getMatrixAt(24+all.indexOf(t),matrix);
   const p=new Vector3().setFromMatrixPosition(matrix);
   const seat=p.y-route.elevation(station)-trunkHeight/2;
   for(let sample=0;sample<17;sample++){
    const radial=sample===16?0:.23*trunkWidth,theta=sample*Math.PI/8;
    const ray=new Raycaster(new Vector3(p.x-ox+radial*Math.cos(theta),85,p.z-oz+radial*Math.sin(theta)),new Vector3(0,-1,0));
    const hit=ray.intersectObject(cliff,false)[0];
    assert.ok(hit&&hit.point.y-seat>=.1&&hit.point.y-seat<1.26,`the root at ${station} m sits securely on the snow shelf`);
   }
  }
 }finally{terrain.dispose();kit.dispose();}
});

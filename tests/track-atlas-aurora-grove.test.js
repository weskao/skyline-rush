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
    const added=priorWindow.filter(({station})=>station>=3000);
    assert.deepEqual(added.map(({station})=>station),newStations);
    assert.ok(added.filter(({lane})=>lane<0).length>=6);
    assert.ok(added.filter(({lane})=>lane>0).length>=6);
    assert.equal(auroraFirCompanions(2880,4260,'low').length,0);
    const mid=auroraFirCompanions(2880,3780,'medium').filter(({station})=>station>=3000);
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

import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Raycaster, Scene, Vector3 } from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { AURORA_FIR_COMPANIONS, auroraFirCompanions, auroraForestBand } from '../src/aurora-forest-bands.ts';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';

test('Aurora firs retain their authored world station and shape after ring recycling and quality changes',()=>{
  const route=classicRoadRoute('aurora'), a=createClassicTrackScenery(new Scene()), b=createClassicTrackScenery(new Scene());
  const stations=[2400,2460,2520,2580,2640,2700];
  const read=(kit,s)=>{
    const [x,z]=route.point(s), [x1,z1]=route.point(s,1);
    const length=Math.hypot(x1-x,z1-z), m=new Matrix4(), p=new Vector3();
    const layers=kit.groups.aurora.children;
    assert.equal(layers.length,4,'all variants reuse the four existing instance draws');
    return layers.slice(0,3).map(mesh=>{
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m);
        p.setFromMatrixPosition(m);
        if(Math.abs(((p.x-x)*(z1-z)-(p.z-z)*(x1-x))/length)<.025)return [...m.elements];
      }
      throw Error('no streamed fir at '+s);
    });
  };
  try{
    a.update('aurora',route,2406,'high');
    b.update('aurora',route,2346,'medium');
    b.update('aurora',route,2406,'medium');
    const exact=stations.map(s=>read(a,s));
    assert.deepEqual(stations.map(s=>read(b,s)),exact,'quality and window rebase cannot move a fixed tree');
    b.update('aurora',route,2406,'low');
    assert.deepEqual(stations.slice(0,5).map(s=>read(b,s)),exact.slice(0,5));
    const heights=exact.map(row=>new Vector3().setFromMatrixScale(new Matrix4().fromArray(row[0])).y);
    assert.ok(Math.max(...heights)-Math.min(...heights)>5,'show grouped young firs and taller trunks');
    for(const row of exact)assert.deepEqual(row[0],row[2],'snow crown follows the same transform');
  }finally{a.dispose();b.dispose();}
});

test('the finite Aurora lakeshore places snow firs inland without adding any instance batches',()=>{
  const route=classicRoadRoute('aurora'), kit=createClassicTrackScenery(new Scene());
  const m=new Matrix4(), p=new Vector3(), extents=[];
  const read=(first, i)=>{
    const s=first+i*60,[x,z]=route.point(s),[rightX,rightZ]=route.point(s,1);
    const layers=kit.groups.aurora.children;
    assert.equal(layers.length,4);
    layers[0].getMatrixAt(i,m);
    p.setFromMatrixPosition(m);
    const lane=(p.x-x)*(rightX-x)+(p.z-z)*(rightZ-z);
    const h=new Vector3().setFromMatrixScale(m).y;
    layers[2].getMatrixAt(i,m);
    assert.deepEqual(p.toArray(),new Vector3().setFromMatrixPosition(m).toArray());
    return {lane,h};
  };
  try{
    for(const first of [0,1440]){
      kit.update('aurora',route,first+121,'high',true);
      assert.equal(kit.groups.aurora.children[0].count,first===0?36:24);
      for(let i=0;i<24&&first+i*60<1990;i++){
        const {lane,h}=read(first,i);
        assert.ok(lane<=-24&&lane>=-58,`lake-side obstruction at ${first+i*60}m: ${lane}`);
        extents.push(h);
      }
    }
    assert.ok(Math.max(...extents)-Math.min(...extents)>8);
    kit.update('aurora',route,121,'high',true);
    kit.update('aurora',route,121,'high',false);
    assert.ok(read(0,1).lane>0,'the endless generic arrangement must not inherit the finite shore');
    kit.update('aurora',route,121,'high',true);
    assert.ok(read(0,1).lane<=-24,'restoring finite mode must invalidate the window');
  }finally{kit.dispose();}
});

test('the finite fir-lined bends show a varied forest edge without entering the snow rim',()=>{
  const rows=Array.from({length:33},(_,i)=>2040+i*60);
  const bands=rows.map(s=>auroraForestBand(s));
  assert.ok(bands.every(v=>Math.abs(v.lane)<=39),'firs need to appear beside the race corridor rather than on distant peaks');
  assert.ok(bands.every(v=>Math.abs(v.lane)-v.radius>=17),'crowns preserve at least 5m beyond the driveable half-width');
  for(const sign of [-1,1]){
    const near=bands.filter(v=>Math.sign(v.lane)===sign&&Math.abs(v.lane)<29);
    assert.ok(near.length>=4,'both S-bend banks have visible nearer stands');
  }
  assert.ok(rows.map(s=>auroraForestBand(s,false)).every(v=>Math.abs(v.lane)>=49),'unlimited scenery keeps its own open pattern');
});

test('finite Aurora keeps irregular, darker fir crowns in the same two instanced batches',()=>{
  const kit=createClassicTrackScenery(new Scene()), route=classicRoadRoute('aurora');
  const [body,trunk,snow]=kit.groups.aurora.children;
  const snapshot=m=>({points:[...m.geometry.attributes.position.array],faces:[...m.geometry.index.array],tint:m.material.color.getHex()});
  try{
    kit.update('aurora',route,1120,'high',false);
    const previous=[snapshot(body),snapshot(snow)];
    const trunkGeo=trunk.geometry;
    kit.update('aurora',route,1120,'high',true);
    const next=[snapshot(body),snapshot(snow)];
    const naturalBody=body.geometry, naturalSnow=snow.geometry;
    for(const geo of [naturalBody,naturalSnow]){
      assert.ok(geo.boundingBox&&!geo.boundingBox.isEmpty(),'new crowns are ready for shared bounds checks');
    }
    for(const [i,part] of next.entries()){
      if(i){
        assert.deepEqual(part.faces,previous[i].faces);
        assert.equal(part.points.length,previous[i].points.length);
      }else{
        assert.equal(part.faces.length,previous[0].faces.length+28*3);
        assert.equal(part.points.length,previous[0].points.length+16*3);
      }
      assert.notDeepEqual(part.points,previous[i].points);
      assert.ok(part.tint<previous[i].tint,'snow and needles avoid the flat pale bands');
    }
    assert.equal(trunk.geometry,trunkGeo);
    kit.update('aurora',route,1190,'medium',true);
    assert.equal(body.geometry,naturalBody);
    assert.equal(snow.geometry,naturalSnow);
    kit.update('aurora',route,1190,'medium',false);
    assert.deepEqual([snapshot(body),snapshot(snow)],previous,'Endless keeps its original asset');
  }finally{kit.dispose();}
});

test('the S-bend companions root on the snow shelf without adding any forest or curb draws',()=>{
  const route=classicRoadRoute('aurora'), terrainScene=new Scene(), slope=createAuroraEscarpment(terrainScene);
  const kit=createClassicTrackScenery(new Scene()), m=new Matrix4(), ray=new Raycaster();
  const anchors=AURORA_FIR_COMPANIONS.filter(({station})=>station>=1990&&station<3000).map(({station,lane})=>[station,lane]);
  assert.deepEqual(anchors.slice(0,8),[[2064,36],[2202,-33],[2364,-33],[2484,39],[2544,33],[2730,-39],[2844,42],[2970,-36]]);
  const layers=kit.groups.aurora.children;
  const counts=()=>layers.map(mesh=>mesh.count);
  const record=(slot)=>layers.slice(0,3).map(mesh=>{mesh.getMatrixAt(slot,m);return [...m.elements]});
  try{
    kit.update('aurora',route,2100,'high',true);
    assert.deepEqual(counts(),[103,103,103,24],'the closer firs and the row behind them extend only the existing forest batches');
    const slots=auroraFirCompanions(1980,3360,'high').map(({station})=>station);
    const matrices=anchors.map(([station,lane],i)=>{
      const [canopy,trunk,snow]=record(24+slots.indexOf(station));
      assert.deepEqual(canopy,snow,'snow sits on the corresponding needles');
      const [x,z]=route.point(station,lane), [ox,oz]=route.point(station);
      const radius=Math.hypot(canopy[0],canopy[2]);
      assert.ok(Math.abs(lane)-radius>23,'crowns cannot overhang road-side arrow signs');
      assert.ok(Math.hypot(trunk[12]-x,trunk[14]-z)<.002);
      slope.update(route,station,'high');terrainScene.updateMatrixWorld(true);
      const surface=terrainScene.getObjectByName('Aurora snow-layered escarpment');
      const root=trunk[13]-trunk[5]/2, embedded=[];
      for(const [dx,dz] of [[0,0],[-.46,0],[.46,0],[0,-.46],[0,.46]]){
        ray.set(new Vector3(x-ox+dx,65,z-oz+dz),new Vector3(0,-1,0));
        const hit=ray.intersectObject(surface,false).at(0);
        assert.ok(hit,'the whole root rests on authored terrain, not on the camera-local backdrop');
        embedded.push(route.elevation(station)+hit.point.y-root);
      }
      assert.ok(Math.min(...embedded)>(i<8?.12:.05)&&Math.min(...embedded)<.17&&Math.max(...embedded)<1.46,
        'the downhill edge of the root stays seated on the actual slope: '+station);
      return [canopy,trunk,snow];
    });
    kit.update('aurora',route,2100,'medium',true);
    assert.deepEqual(counts(),[46,46,46,16]);
    assert.deepEqual(Array.from({length:30},(_,i)=>record(16+i)),matrices.filter((_,i)=>i%2===0&&anchors[i][0]<=2880));
    kit.update('aurora',route,2100,'low',true);
    assert.deepEqual(counts(),[8,8,8,8]);
    kit.update('aurora',route,2100,'high',false);
    assert.deepEqual(counts(),[24,24,24,24]);
    kit.update('aurora',route,4150,'high',true);
    assert.deepEqual(counts(),[24,24,24,24]);
  }finally{slope.dispose();kit.dispose();}
});

test('finite Aurora fir stands after the snow gallery keep their lane and shape when viewing stations in a different order',()=>{
  const route=classicRoadRoute('aurora');
  const direct=createClassicTrackScenery(new Scene()), toured=createClassicTrackScenery(new Scene());
  const stations=[7680,7740,7800,7860,7920], m=new Matrix4(), p=new Vector3();
  const read=(kit,station)=>{
    const [x,z]=route.point(station),[rX,rZ]=route.point(station,1);
    return kit.groups.aurora.children.slice(0,3).map(mesh=>{
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m);
        p.setFromMatrixPosition(m);
        if(Math.abs((p.x-x)*(rZ-z)-(p.z-z)*(rX-x))<.025)return [...m.elements];
      }
      throw Error('No tree at '+station);
    });
  };
  try{
    direct.update('aurora',route,7760,'high',true);
    toured.update('aurora',route,6760,'high',true);
    toured.update('aurora',route,7760,'high',true);
    const poses=stations.map(s=>read(direct,s));
    assert.deepEqual(stations.map(s=>read(toured,s)),poses,'returning to a station cannot change the distant outline');
    for(const quality of ['medium','low']){
      toured.update('aurora',route,7760,quality,true);
      assert.deepEqual(stations.map(s=>read(toured,s)),poses,'the same firm placements survive quality switching');
    }
  }finally{direct.dispose();toured.dispose();}
});

test('Aurora lakeshore clusters sit on the measured left footing and reuse existing batches at all tiers',()=>{
  const anchors=AURORA_FIR_COMPANIONS.filter(({station})=>station<1990);
  assert.equal(anchors.length,12);
  const route=classicRoadRoute('aurora'),terrain=new Scene(),slope=createAuroraEscarpment(terrain);
  const kit=createClassicTrackScenery(new Scene()),m=new Matrix4(),ray=new Raycaster();
  const batches=kit.groups.aurora.children;
  try{
    kit.update('aurora',route,1000,'high',true);
    assert.equal(batches.length,4);
    assert.deepEqual(batches.map(x=>x.count),[36,36,36,24]);
    for(const [i,{station,lane,radius}] of anchors.entries()){
      assert.ok(lane+radius < -25,'keep every crown inland of the rail and arrow indicators');
      batches[1].getMatrixAt(24+i,m);
      const [x,z]=route.point(station,lane),[originX,originZ]=route.point(station);
      assert.ok(Math.hypot(m.elements[12]-x,m.elements[14]-z)<.002);
      const root=m.elements[13]-m.elements[5]/2;
      slope.update(route,station,'high');terrain.updateMatrixWorld(true);
      const mesh=terrain.getObjectByName('Aurora snow-layered escarpment'),clearance=[];
      for(const [dx,dz] of [[0,0],[-.46,0],[.46,0],[0,-.46],[0,.46]]){
        ray.set(new Vector3(x-originX+dx,65,z-originZ+dz),new Vector3(0,-1,0));
        const hit=ray.intersectObject(mesh,false)[0];
        assert.ok(hit,'tree footing must meet the real authored snow wall');
        clearance.push(route.elevation(station)+hit.point.y-root);
      }
      assert.ok(Math.min(...clearance)>=.13&&Math.min(...clearance)<=.15);
    }
    kit.update('aurora',route,1000,'low',true);
    assert.deepEqual(batches.map(x=>x.count),[8,8,8,8],'Low has no new forest layers');
    kit.update('aurora',route,1000,'high',false);
    assert.deepEqual(batches.map(x=>x.count),[24,24,24,24],'Endless does not add the finite shoreline clusters');
  }finally{slope.dispose();kit.dispose();}
});

test('Aurora uploads one visible matrix prefix per layer, even after hidden or lower-tier updates',()=>{
  const scene=new Scene(), route=classicRoadRoute('aurora'), kit=createClassicTrackScenery(scene);
  try {
    const layers=kit.groups.aurora.children.slice(0,3);
    const expectPrefix=count=>layers.forEach(mesh=>{
      assert.deepEqual(mesh.instanceMatrix.updateRanges,[{start:0,count:count*16}]);
    });
    const upload=()=>layers.forEach(({instanceMatrix:a})=>a.onUploadCallback());
    kit.update('aurora',route,180,'low',true);
    assert.ok(layers.every(m=>m.instanceMatrix.count>24));
    expectPrefix(8);
    upload(); // The first WebGL upload copies the full allocation and consumes the queued prefix.
    const versions=layers.map(m=>m.instanceMatrix.version);
    kit.update('aurora',route,185,'low',true);
    assert.deepEqual(layers.map(m=>m.instanceMatrix.version),versions);
    assert.ok(layers.every(m=>m.instanceMatrix.updateRanges.length===0));

    kit.update('aurora',route,3260,'high',true);
    const high=layers[0].count;
    assert.ok(high>24&&high<=layers[0].instanceMatrix.count);
    expectPrefix(high);
    kit.hide();
    kit.update('aurora',route,3260,'medium',true);
    assert.ok(layers[0].count<high);
    expectPrefix(high); // Updates may pile up without a WebGL render between them.
    upload();
    kit.update('aurora',route,3330,'medium',true);
    expectPrefix(layers[0].count);
    upload();

    kit.update('aurora',route,3330,'low',false);
    expectPrefix(8);
    assert.deepEqual(kit.groups.aurora.children[3].instanceMatrix.updateRanges,[]);
  } finally { kit.dispose(); }
});

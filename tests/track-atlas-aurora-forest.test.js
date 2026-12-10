import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene, Vector3 } from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { auroraForestBand } from '../src/aurora-forest-bands.ts';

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
      assert.equal(kit.groups.aurora.children[0].count,24);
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

test('finite Aurora has irregular, darker fir crowns without increasing instanced geometry',()=>{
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
      assert.deepEqual(part.faces,previous[i].faces);
      assert.equal(part.points.length,previous[i].points.length);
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

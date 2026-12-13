import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { CANYON_GAP } from '../src/track-profile-road.ts';

test('Canyon bridge ends expose supported deck and never fill the flight gap',()=>{
  const scene=new THREE.Scene(), scenery=createClassicTrackScenery(scene), route=classicRoadRoute('canyon');
  try{
    scenery.update('canyon',route,CANYON_GAP.from-100,'medium');
    const kit=scene.getObjectByName('Canyon broken bridge structure');
    assert.ok(kit?.isMesh && kit.visible);
    assert.ok(kit.material.depthWrite && !kit.material.transparent);
    const geom=kit.geometry, pos=geom.getAttribute('position');
    assert.equal(geom.getAttribute('color').count,pos.count);
    const bridgeCount=geom.userData.bridgeStructuralVertices;
    assert.ok(bridgeCount>=144 && bridgeCount<=1200 && pos.count<=1500,'bounded one-draw bridge and valley mesh');
    let departure=0,arrival=0;
    const samples=Array.from({length:490},(_,i)=>{
      const s=3450+i*1.25, [x,z]=route.point(s), yaw=route.heading(s);
      return {s,x,z, fx:Math.sin(yaw),fz:-Math.cos(yaw),rx:Math.cos(yaw),rz:Math.sin(yaw)};
    });
    for(let i=0;i<bridgeCount;i++){
      let best=Infinity,station=0,lane=0;
      for(const p of samples){
        const dx=pos.getX(i)-p.x,dz=pos.getZ(i)-p.z;
        const along=Math.abs(dx*p.fx+dz*p.fz);
        if(along<best){
          best=along;station=p.s;lane=dx*p.rx+dz*p.rz;
        }
      }
      assert.ok(station<CANYON_GAP.from+1.5||station>CANYON_GAP.to-1.5,'mesh spans the flying gap');
      assert.ok(pos.getY(i)<route.elevation(station)+.02,'mesh is above the skid surface');
      assert.ok(Math.abs(lane)<14,'bridge body escapes the authored deck edge');
      if(pos.getY(i)<route.elevation(station)-35)station<CANYON_GAP.from ? departure++ : arrival++;
    }
    assert.ok(departure>=8&&arrival>=8,'real concrete piers reach well below both slabs');
    scenery.update('canyon',route,CANYON_GAP.to+35,'high');
    assert.equal(kit.geometry,geom,'tiers and motion should reuse geometry');
    scenery.update('canyon',route,5600,'low');
    assert.equal(kit.visible,false,'do not draw far beyond the valley');
    scenery.update('aurora',classicRoadRoute('aurora'),3672,'high');
    assert.equal(kit.visible,false);
  }finally{
    scenery.dispose();
    assert.equal(scene.getObjectByName('Canyon broken bridge structure'),undefined);
  }
});

test('fresh classic ground stays intact until the actual Canyon ravine becomes visible', async()=>{
  const {createClassicBackdrop}=await import('../src/classic-backdrop.ts');
  const route=classicRoadRoute('canyon'), scene=new THREE.Scene(), box=new THREE.BoxGeometry();
  const {sea}=createClassicBackdrop(scene,box,()=>{});
  const scenery=createClassicTrackScenery(scene,sea);
  try {
    const cut=sea.material.uniforms.canyonRavine.value;
    const clear=()=>assert.deepEqual(cut.toArray(),[0,0,0,0],'a default unit direction must not punch a hole in the ground');
    clear();
    for(const [track,at] of [['aurora',1090],['canyon',675],['canyon',5345]]) {
      scenery.update(track,classicRoadRoute(track),at,'high');
      clear();
    }
    scenery.update('canyon',route,3560,'high');
    assert.ok(cut.z*cut.z+cut.w*cut.w>.98,'the real bridge still opens the background');
    scenery.update('canyon',route,5345,'high');
    clear();
  } finally {
    scenery.dispose();
    for(const m of scene.children)if(m.isMesh){m.geometry.dispose();m.material.dispose();}
  }
});

test('the Canyon ravine reveals a real floor below the bridge and restores the common backdrop', async()=>{
  const {createClassicBackdrop}=await import('../src/classic-backdrop.ts');
  const scene=new THREE.Scene(), route=classicRoadRoute('canyon');
  const box=new THREE.BoxGeometry();
  const {sea}=createClassicBackdrop(scene,box,()=>{});
  const scenery=createClassicTrackScenery(scene,sea);
  try{
    scenery.update('canyon',route,3560,'medium');
    const cut=sea.material.uniforms.canyonRavine?.value;
    assert.ok(cut?.isVector4 && cut.z*cut.z+cut.w*cut.w>.98);
    assert.match(sea.material.fragmentShader,/discard/);
    const mesh=scene.getObjectByName('Canyon broken bridge structure');
    const pos=mesh.geometry.getAttribute('position'), count=mesh.geometry.userData.bridgeStructuralVertices;
    assert.ok(count<pos.count && count>140,'the ravine must share the same opaque mesh, after the bridge vertices');
    let deepest=Infinity;
    for(let n=count;n<pos.count;n++)deepest=Math.min(deepest,pos.getY(n));
    assert.ok(deepest<route.elevation(3752)-75,'visible valley floor must lie below the concrete supports');
    const worldGround=sea.position.y+route.elevation(3560);
    scenery.update('canyon',route,3880,'low');
    assert.ok(Math.abs(sea.position.y+route.elevation(3880)-worldGround)<1e-5);
    scenery.update('aurora',classicRoadRoute('aurora'),3555,'medium');
    assert.equal(cut.z,0);
    assert.equal(cut.w,0);
    assert.equal(sea.position.y,-6);
  }finally{scenery.dispose();box.dispose();}
});

test('Canyon bridge fascia has angled, recessed joints without an added draw',()=>{
  const scene=new THREE.Scene(), scenery=createClassicTrackScenery(scene), route=classicRoadRoute('canyon');
  try {
    scenery.update('canyon',route,3700,'high');
    const mesh=scene.getObjectByName('Canyon broken bridge structure');
    const geo=mesh.geometry,p=geo.getAttribute('position'),c=geo.getAttribute('color');
    const spans=geo.userData.fasciaJointSpans;
    assert.equal(spans?.length,8,'two masonry recesses on each end and side');
    assert.equal(geo.groups.length,0);
    assert.ok(!mesh.material.transparent&&mesh.material.depthWrite);
    const offsets=[-1,1];
    for (const {from,to,station,side} of spans){
      const mid=route.point(station);
      const cross=route.point(station,side);
      const radial=[];
      for(let i=from;i<to;i++)radial.push((p.getX(i)-mid[0])*(cross[0]-mid[0])+(p.getZ(i)-mid[1])*(cross[1]-mid[1]));
      assert.ok(radial.length>=4&&Math.min(...radial)<11.89&&Math.max(...radial)>11.9,'the dark seam is inset from its two faces');
      assert.ok(c.getX(from+2)<c.getX(from), 'the inner edge has aged concrete color');
      assert.ok(offsets.includes(side));
    }
  }finally{scenery.dispose();}
});

test('Canyon ravine colors have localized iron seams and stained chutes without geometry overlays',()=>{
  const scene=new THREE.Scene(), scenery=createClassicTrackScenery(scene), route=classicRoadRoute('canyon');
  try{
    scenery.update('canyon',route,3750,'high');
    const mesh=scene.getObjectByName('Canyon broken bridge structure');
    const g=mesh.geometry,p=g.getAttribute('position'), colors=g.getAttribute('color');
    const base=g.userData.bridgeStructuralVertices;
    const cross=36, rows=7;
    assert.equal(p.count-base,cross*rows+1);
    assert.equal(colors.count,p.count);
    let variation=0;
    for(let r=1;r<rows-1;r++){
      const hue=[];
      for(let i=0;i<cross;i++){
        const n=base+r*cross+i;
        hue.push(colors.getY(n)/colors.getX(n));
      }
      variation+=Math.max(...hue)-Math.min(...hue)>.07 ? 1 : 0;
    }
    assert.ok(variation>=3,'at least three rock bands vary in mineral color, not just brightness');
    assert.equal(g.groups.length,0);
    assert.equal(mesh.material.transparent,false);
  }finally{scenery.dispose();}
});

test('Canyon pier bodies carry runoff stains in their original concrete vertices',()=>{
  const scene=new THREE.Scene(), scenery=createClassicTrackScenery(scene), route=classicRoadRoute('canyon');
  try{
    scenery.update('canyon',route,3675,'high');
    const { geometry:g,material }=scene.getObjectByName('Canyon broken bridge structure');
    const p=g.attributes.position,c=g.attributes.color,spans=g.userData.pierBodySpans;
    assert.equal(spans?.length,4);
    for(const {from,to} of spans){
      assert.equal(to-from,24,'retain the six original opaque box faces');
      let lo=Infinity,hi=-Infinity;
      for(let i=from;i<to;i++){lo=Math.min(lo,p.getY(i));hi=Math.max(hi,p.getY(i));}
      const bottom=[],top=[];
      for(let i=from;i<to;i++)(p.getY(i)<(hi+lo)/2?bottom:top).push(c.getX(i));
      const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
      assert.ok(mean(bottom)<mean(top)*.78,'toe dampness is darker than exposed upper concrete');
      assert.ok(Math.max(...top)-Math.min(...top)>.007,'surface stain is not one uniform vertical gradient');
    }
    assert.equal(g.groups.length,0);
    assert.equal(material.transparent,false);
  }finally{scenery.dispose();}
});

test('Canyon broken bridge reinforcement sags toward the gap below both deck surfaces',()=>{
  const scene=new THREE.Scene(),scenery=createClassicTrackScenery(scene),route=classicRoadRoute('canyon');
  try{
    scenery.update('canyon',route,CANYON_GAP.from-75,'high');
    const geometry=scene.getObjectByName('Canyon broken bridge structure').geometry;
    const p=geometry.getAttribute('position'), colors=geometry.getAttribute('color');
    const iron=new THREE.Color('#6b4332');
    const rods=[];
    for(let i=0;i<geometry.userData.bridgeStructuralVertices;i++){
      if(Math.abs(colors.getX(i)-iron.r)+Math.abs(colors.getY(i)-iron.g)+Math.abs(colors.getZ(i)-iron.b)<1e-6){
        if(!rods.length||rods.at(-1).at(-1)!==i-1)rods.push([]);
        rods.at(-1).push(i);
      }
    }
    assert.ok(rods.length>=4,'both torn decks keep visible exposed reinforcement');
    const ends=[{s:CANYON_GAP.from,sign:1},{s:CANYON_GAP.to,sign:-1}].map(e=>({...e,point:route.point(e.s)}));
    const touched=new Set();
    for(const rod of rods){
      const i=rod[0],end=ends.toSorted((a,b)=>Math.hypot(a.point[0]-p.getX(i),a.point[1]-p.getZ(i))-
        Math.hypot(b.point[0]-p.getX(i),b.point[1]-p.getZ(i)))[0];
      touched.add(end.s);
      const heading=route.heading(end.s);
      const ranked=rod.map(v=>({
        toward:end.sign*((p.getX(v)-end.point[0])*Math.sin(heading)-(p.getZ(v)-end.point[1])*Math.cos(heading)),
        y:p.getY(v),
      })).sort((a,b)=>a.toward-b.toward);
      const anchor=ranked[0], tip=ranked.at(-1);
      assert.ok(anchor.y-tip.y>.32,'gap-facing steel tip must visibly drop below its anchored end');
      assert.ok(ranked.every(v=>v.y<route.elevation(end.s)-.6),'neither rod end may project into the road surface');
    }
    assert.equal(touched.size,2);
  }finally{scenery.dispose();}
});

test('Canyon bridge broad side faces retain concrete wear variation without adding fascia geometry',()=>{
  const scene=new THREE.Scene(),scenery=createClassicTrackScenery(scene),route=classicRoadRoute('canyon');
  try{
    scenery.update('canyon',route,CANYON_GAP.from+5,'high');
    const mesh=scene.getObjectByName('Canyon broken bridge structure'),g=mesh.geometry;
    const colors=g.attributes.color,p=g.attributes.position,spans=g.userData.fasciaPatinaSpans;
    assert.equal(spans?.length,24,'retain the original plain-panel runs');
    let varied=0;
    for(const {from,to} of spans){
      assert.equal(to-from,4,'each rectangular face remains two triangles');
      const [a,b,c,d]=[0,1,2,3].map(x=>colors.getX(from+x));
      const top=(a+b)*.5,bottom=(c+d)*.5;
      assert.ok(bottom<top*.87,'drainage stains deepen below the exposed slab lip');
      if(Math.abs(c-d)>.01)varied++;
      assert.ok(Math.min(p.getY(from),p.getY(from+1))>
        Math.min(p.getY(from+2),p.getY(from+3)));
    }
    assert.ok(varied>=15,'wet deposits vary side to side rather than form a single repeated stripe');
    assert.equal(g.groups.length,0);
    assert.equal(mesh.material.transparent,false);
  }finally{scenery.dispose();}
});

test('Canyon ravine has shadowed asymmetric rock ribs while its clipped lip keeps the same envelope',async()=>{
  const { canyonRavineFrame, CANYON_RAVINE_CENTER, RAVINE_CROSS, RAVINE_ALONG }=await import('../src/canyon-ravine.ts');
  const scene=new THREE.Scene(),scenery=createClassicTrackScenery(scene),route=classicRoadRoute('canyon');
  try{
    scenery.update('canyon',route,CANYON_RAVINE_CENTER,'high');
    const geometry=scene.getObjectByName('Canyon broken bridge structure').geometry;
    const cut=canyonRavineFrame(route,route.elevation(CANYON_RAVINE_CENTER));
    const p=geometry.attributes.position, base=geometry.userData.bridgeStructuralVertices;
    assert.equal(p.count-base,36*7+1);
    const ring=row=>Array.from({length:36},(_,i)=>{
      const idx=base+row*36+i,x=p.getX(idx)-cut.x,z=p.getZ(idx)-cut.z;
      return Math.hypot((x*cut.cos+z*cut.sin)/RAVINE_CROSS,(x*cut.sin-z*cut.cos)/RAVINE_ALONG);
    });
    assert.ok(ring(0).every(radius=>Math.abs(radius-1.1)<.001),'do not alter the rim that meets the backdrop clip');
    for(const row of [2,3,4]){
      const radii=ring(row);
      assert.ok(Math.max(...radii)-Math.min(...radii)>.135,'the cut contains visibly alternating buttresses and deep facets');
      assert.ok(Math.max(...radii)<1.08);
    }
    for(let i=base+36;i<p.count;i++)assert.ok(p.getY(i)<cut.ground+4);
    assert.equal(geometry.groups.length,0);
  } finally { scenery.dispose(); }
});

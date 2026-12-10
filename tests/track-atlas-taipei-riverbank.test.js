import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Scene,ShaderLib,Vector3} from 'three';
import {createWorldTourScene,detailPlan} from '../src/world-tour-scene.js';
import {createSceneryKit,sceneryPlan,terrainHeight} from '../src/world-tour-scenery.js';
import {createTaipeiRiverbank,createTaipeiRiverGeometry,TAIPEI_RIVER_NAME,TAIPEI_RIVER_WATER_Y} from '../src/taipei-riverbank.ts';
import {trackFrame} from '../src/track-paths.ts';
import {RACE_TRACKS} from '../src/game.js';

test('Taipei river, quay and recessed amber fittings use one opaque mesh with a level river',()=>{
  const {geometry,ranges}=createTaipeiRiverGeometry();
  try {
    const xyz=geometry.attributes.position, code=geometry.attributes.riverCode;
    assert.equal(code.count,xyz.count);
    assert.ok(geometry.index.count<20000&&ranges.length>25);
    assert.equal(ranges.at(-1),geometry.index.count);
    let river=0,lights=0;
    for(let i=0;i<xyz.count;i++){
      const s=code.getX(i),kind=code.getZ(i),p=new Vector3().fromBufferAttribute(xyz,i);
      const f=trackFrame('taipei',s,true);
      const dx=p.x-f.point.x,dz=p.z-f.point.z;
      assert.ok(dx*f.right[0]+dz*f.right[2]>(kind===5||kind===-2?12.65:18.2));
      if(kind===1){river++;assert.ok(Math.abs(p.y-TAIPEI_RIVER_WATER_Y)<1e-4);}
      if(kind===-1)lights++;
    }
    assert.ok(river>200&&lights>200);
  }finally{geometry.dispose();}
});

test('Taipei river streams by draw range and freezes ripples without rebuilding on Low',()=>{
  const scene=new Scene(), tour=createWorldTourScene(scene), sections=RACE_TRACKS.taipei.sections;
  try{
    tour.update('taipei',2500,'high',sections,2,false);
    assert.equal(scene.getObjectByName(TAIPEI_RIVER_NAME),undefined);
    const sample=scene.getObjectByName('Taipei river shader sample');
    assert.equal(sample.parent.visible,false,'the sample only draws in the warmup pass');
    assert.equal(sample.geometry.attributes.riverCode.count,3);
    tour.update('taipei',7600,'high',sections,3,false);
    const mesh=scene.getObjectByName(TAIPEI_RIVER_NAME);
    assert.ok(mesh.visible && mesh.material.depthWrite && !mesh.material.transparent);
    const geo=mesh.geometry, material=mesh.material;
    assert.equal(sample.material,material,'warmup and streamed water share the exact variant');
    const first=geo.drawRange.start;
    assert.ok(geo.drawRange.count<geo.index.count);
    const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
    material.onBeforeCompile(shader,undefined);
    assert.equal(shader.uniforms.taipeiRiverTime.value,3);
    tour.update('taipei',8450,'low',sections,9,true);
    assert.equal(mesh.geometry,geo);
    assert.equal(mesh.material,material);
    assert.ok(geo.drawRange.start>first);
    assert.equal(shader.uniforms.taipeiRiverTime.value,0);
    tour.update('taipei',8450,'high',sections,9,false,true);
    assert.equal(mesh.visible,false);
  } finally {tour.dispose();}
});

test('Taipei warms only the quay shader before start, then reuses its material on the streamed river',()=>{
  const parent=new Group(), shaderParent=new Group(), river=createTaipeiRiverbank(parent,shaderParent);
  try {
    river.update('taipei',0,'low',0,false,false);
    const warm=shaderParent.children[0];
    assert.equal(parent.children.length,0,"warmup must stay out of the streamed chunk budget");
    assert.ok(warm?.isMesh,'a hidden warmup sample must exist before the quay arrives');
    assert.equal(warm.visible,false);
    assert.ok(warm.geometry.attributes.position.count<=4);
    assert.ok(warm.geometry.hasAttribute('riverCode'));
    assert.equal(warm.material.customProgramCacheKey(),'taipei-quay-ripple-v4');
    let disposed=0;
    warm.geometry.addEventListener('dispose',()=>disposed++);
    river.update('taipei',9400,'low',1,false,false);
    const real=parent.children[0];
    assert.equal(parent.children.length,1);
    assert.notStrictEqual(real,warm);
    assert.strictEqual(real.material,warm.material);
    assert.equal(shaderParent.children.length,0);
    assert.equal(disposed,1);
    assert.equal(real.visible,true);
  }finally{river.dispose();}
  assert.equal(parent.children.length,0);
});

test('Taipei opposite-bank embankment meets the water and sits behind an opaque skyline',()=>{
 const {geometry,ranges}=createTaipeiRiverGeometry();
 try{
  const xyz=geometry.attributes.position, code=geometry.attributes.riverCode;
  let bank=0, sky=0;
  const shore=new Set(), water=new Set();
  const race=[];
  for(let s=0;s<=10220;s+=12){
   const {point}=trackFrame('taipei',s,true);race.push([point.x,point.z]);
  }
  for(const path of RACE_TRACKS.taipei.sections.filter(section=>section.type==='shortcut')){
   for(let s=path.from;s<=path.to;s+=12){
    const {point,right}=trackFrame('taipei',s,true);
    race.push([point.x+right[0]*path.x,point.z+right[2]*path.x]);
   }
  }
  const key=i=>`${code.getX(i)}:${code.getY(i)}`;
  for(let i=0;i<xyz.count;i++){
   const kind=code.getZ(i);
   if(kind===1&&code.getY(i)>=114&&Math.abs(xyz.getY(i)-TAIPEI_RIVER_WATER_Y)<.0001)water.add(key(i));
   if(kind===2){bank++;if(Math.abs(xyz.getY(i)-TAIPEI_RIVER_WATER_Y)<.0001)shore.add(key(i));}
   if(kind===3){sky++;assert.ok(code.getY(i)>=150);assert.ok(xyz.getY(i)>-2);}
   if((kind>=2&&kind<=4)||kind===6||kind===7){
    const x=xyz.getX(i),z=xyz.getZ(i);
    for(const [px,pz] of race)assert.ok((x-px)**2+(z-pz)**2>100**2);
   }
  }
  assert.ok(bank>400 && sky>200);
  assert.ok(shore.size>100);
  for(const coordinate of shore)assert.ok(water.has(coordinate),'bank contact does not leave a water-edge gap');
  assert.equal(geometry.index.count,ranges.at(-1));
  const legacyIndices=Array.from(geometry.index.array).filter(i=>![-2,5].includes(code.getZ(i)));
  assert.ok(legacyIndices.length<12000);
  assert.ok(geometry.index.count<19500);
 }finally{geometry.dispose();}
});

test('Taipei releases river geometry and material on map exit but reuses them while moving within the route',()=>{
 const parent=new Group(), shaderParent=new Group(), river=createTaipeiRiverbank(parent,shaderParent);
 try{
  river.update('taipei',7900,'high',0,false,false);
  const first=parent.getObjectByName(TAIPEI_RIVER_NAME);
  let geometry=0,material=0;
  first.geometry.addEventListener('dispose',()=>geometry++);
  first.material.addEventListener('dispose',()=>material++);
  river.update('taipei',5400,'high',1,false,false);
  river.update('taipei',9050,'high',2,false,false);
  assert.strictEqual(parent.getObjectByName(TAIPEI_RIVER_NAME),first);
  assert.equal(geometry+material,0);
  river.update('cosmic',4000,'high',2,false,false);
  assert.equal(parent.children.length,0);
  assert.deepEqual([geometry,material],[1,1]);
  river.update('taipei',100,'high',3,false,false);
  assert.equal(shaderParent.children.length,1);
  river.update('taipei',7900,'high',4,false,false);
  assert.notEqual(parent.getObjectByName(TAIPEI_RIVER_NAME),first);
  assert.equal(shaderParent.children.length,0);
 } finally{river.dispose();}
});

test('riverside approach gets a low amber parapet behind the right curb, with access breaks after the tunnel',()=>{
 const {geometry,ranges}=createTaipeiRiverGeometry();
 try{
  const code=geometry.attributes.riverCode, positions=geometry.attributes.position;
  const tunnel=RACE_TRACKS.taipei.sections.find(s=>s.type==='tunnel'&&s.from>6000);
  const types=new Map(), lampStations=[];
  let first=Infinity,last=0;
  for(let i=0;i<code.count;i++){
    const kind=code.getZ(i);
    if(kind!==5&&kind!==-2)continue;
    const s=code.getX(i),x=code.getY(i), frame=trackFrame('taipei',s,true);
    const y=positions.getY(i)-frame.point.y-frame.right[1]*x;
    assert.ok(x>=12.5&&x<14&&y>=-.18&&y<=1.3,'stays behind the curb and below the chase-camera sightline');
    assert.ok(s>=tunnel.to+50&&s<=9560,'keeps the tunnel and runout free');
    if(kind===-2)lampStations.push(s);
    first=Math.min(first,s);last=Math.max(last,s);
    types.set(kind,(types.get(kind)??0)+1);
  }
  assert.ok(types.get(5)>1000&&types.get(-2)>600,'near stonework and amber inlays share the indexed river geometry');
  const gaps=lampStations.slice(1).map((s,i)=>s-lampStations[i]).filter(d=>d>12.8);
  assert.ok(first<7390&&last>9470&&gaps.length>=10,'cover the riverside with regular access breaks');
  assert.equal(ranges.at(-1),geometry.index.count,'no new batch');
 }finally{geometry.dispose();}
});

test('Taipei riverside parapet stops at real bus shelters and opposite-facing shop entries',()=>{
 const {geometry}=createTaipeiRiverGeometry(), kit=createSceneryKit();
 try{
  const pos=geometry.attributes.position,code=geometry.attributes.riverCode;
  const parts=new Map(), p=new Vector3();
  for(let i=0;i<code.count;i++){
   if(code.getZ(i)!==5&&code.getZ(i)!==-2)continue;
   const station=7040+Math.floor((code.getX(i)-7040)/12)*12;
   if(!parts.has(station))parts.set(station,new Box3());
   parts.get(station).expandByPoint(p.fromBufferAttribute(pos,i));
  }
  for(let chunk=60;chunk<=79;chunk++)for(const item of [...sceneryPlan('taipei',chunk),...detailPlan('taipei',chunk,'high')]){
   if(item.side<0||item.distance<7310||item.distance>9580)continue;
   const group=kit.build('taipei',item.kind,item.size);
   kit.place(group,'taipei',item.distance,item.offset,terrainHeight('taipei',item.distance,item.side,item.offset));
   group.updateMatrixWorld(true);
   for(const prop of group.children){
    const box=new Box3().setFromObject(prop);
    for(const [station,part] of parts){
     if(!box.intersectsBox(part))continue;
     const w=box.clone().intersect(part).getSize(p);
     assert.ok(Math.min(w.x,w.y,w.z)<=.055,`${item.kind} intrudes into the parapet at ${station} m`);
    }
   }
  }
 }finally{geometry.dispose();kit.dispose();}
});

test('Taipei riverside skyline has one distant, tiered landmark with a narrow illuminated crown',()=>{
 const {geometry:g,ranges}=createTaipeiRiverGeometry();
 try{
  const p=g.attributes.position,code=g.attributes.riverCode;
  const stations=new Set(),tiers=new Set();
  let top=0;
  for(let i=0;i<code.count;i++){
   const part=code.getZ(i),s=code.getX(i),off=code.getY(i);
   if(part!==6&&part!==7)continue;
   stations.add(Math.floor((s-7040)/24));
   assert.ok(off>=370&&off<=415,'tower belongs on the distant city shore');
   if(part===7)tiers.add(Math.round(p.getY(i)));
   top=Math.max(top,p.getY(i));
  }
  assert.deepEqual([...stations],[74],'keep one skyline anchor in the authored river geometry');
  assert.ok(tiers.size>=10&&top>=215&&top<230,'separate shelves, crown and narrow spire rise above the low city');
  assert.equal(ranges.at(-1),g.index.count,'the anchor shares the river batch');
  assert.ok(g.index.count<19500,'maintain the streamed corridor budget');
 }finally{g.dispose();}
});

test('Taipei carries the level river and outer quay across the finish without touching the gate lanes',()=>{
 const {geometry,ranges}=createTaipeiRiverGeometry();
 try{
  const p=geometry.attributes.position, code=geometry.attributes.riverCode;
  const after=new Map(), seam= new Map();
  let max=0, water=0, promenade=0;
  for(let i=0;i<code.count;i++){
   const s=code.getX(i),x=code.getY(i),kind=code.getZ(i);
   if(s===9560&&kind===1){
    const key=[x,p.getX(i),p.getY(i),p.getZ(i)].join(',');
    seam.set(key,(seam.get(key)??0)+1);
   }
   if(s<=9560)continue;
   assert.ok(x>=18.6,'finish gate keeps the near kerb and all lanes clear');
   assert.ok(kind>=-1&&kind<=2,'do not move the new roadside rail or extend buildings over the finish');
   max=Math.max(max,s);
   if(kind===1){
    water++;
    assert.ok(Math.abs(p.getY(i)-TAIPEI_RIVER_WATER_Y)<.0001);
    if(x>=112){after.set(s,x);assert.ok(x<=115);}
   }
   if(kind===0&&x<19)promenade++;
  }
  assert.ok(water>=160&&promenade>=35,'continuous quay and water continue beyond the banner');
  assert.equal(max,10220);
  assert.ok(seam.size>=3&&[...seam.values()].every(n=>n>=2),'water shares the exact old/new join');
  assert.ok(after.size>=25);
  assert.equal(ranges.at(-1),geometry.index.count);
 }finally{geometry.dispose();}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Scene,ShaderLib,Vector3} from 'three';
import {createWorldTourScene} from '../src/world-tour-scene.js';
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
      assert.ok(dx*f.right[0]+dz*f.right[2]>18.2);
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
    tour.update('taipei',7600,'high',sections,3,false);
    const mesh=scene.getObjectByName(TAIPEI_RIVER_NAME);
    assert.ok(mesh.visible && mesh.material.depthWrite && !mesh.material.transparent);
    const geo=mesh.geometry, material=mesh.material;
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
    assert.equal(warm.material.customProgramCacheKey(),'taipei-quay-ripple-v2');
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
   if(kind>=2){
    const x=xyz.getX(i),z=xyz.getZ(i);
    for(const [px,pz] of race)assert.ok((x-px)**2+(z-pz)**2>100**2);
   }
  }
  assert.ok(bank>400 && sky>200);
  assert.ok(shore.size>100);
  for(const coordinate of shore)assert.ok(water.has(coordinate),'bank contact does not leave a water-edge gap');
  assert.equal(geometry.index.count,ranges.at(-1));
  assert.ok(geometry.index.count<12000);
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

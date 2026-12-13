import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Raycaster, Scene, Vector3 } from 'three';
import { makeLandmark } from '../src/world-tour-landmarks.js';
import { createWorldTourScene, roadObstacles, WORLD_THEMES } from '../src/world-tour-scene.js';
import { trackFrame } from '../src/track-paths.ts';
import { RACE_TRACKS, ROAD_LIMIT } from '../src/game.js';

const meshCount = root => { let count = 0; root.traverse(o=>{ if (o.isMesh) count++; }); return count; };

test('Taipei temple has swept double eaves and an actual entry recess', () => {
  const source = makeLandmark('temple');
  source.updateMatrixWorld(true);
  const eaves = source.children.filter(m=>m.name==='taipei-swept-eave');
  assert.equal(eaves.length,2);
  assert.equal(eaves[0].geometry,eaves[1].geometry);
  assert.ok(eaves[0].geometry.attributes.position.count>=24);
  const fromStreet = (x,y,z=-1) => new Raycaster(new Vector3(x,y,40),new Vector3(0,0,z))
    .intersectObject(source)[0].distance;
  assert.ok(fromStreet(0,5)-fromStreet(5,5)>5,'central recessed portal');
  const roofHeight = x=>new Raycaster(new Vector3(x,30,15),new Vector3(0,-1,0)).intersectObject(eaves[0])[0].point.y;
  assert.ok(roofHeight(24)>roofHeight(0)+1,'eave corners rise above the street-side midline');
  const below = new Raycaster(new Vector3(0,16,15),new Vector3(0,1,0)).intersectObject(eaves[0])[0];
  assert.ok(below && below.point.y<roofHeight(0),'the low chase camera sees a solid soffit');
});

test('the temple is mounted toward the street, clear of road, and merges to the original material budget', () => {
  const scene = new Scene(), tour = createWorldTourScene(scene);
  try {
    const entry = WORLD_THEMES.taipei.landmarks.find(x=>x.kind==='temple');
    tour.update('taipei',entry.at,'high',RACE_TRACKS.taipei.sections);
    const temple = tour.landmarks().find(x=>x.userData.entry===entry);
    scene.updateMatrixWorld(true);
    assert.ok(temple.visible);
    assert.equal(meshCount(temple),5);
    let triangles=0;
    temple.traverse(m=>{
      if (!m.isMesh) return;
      assert.ok(!m.material.transparent && m.material.depthWrite);
      triangles+=(m.geometry.index?.count ?? m.geometry.attributes.position.count)/3;
    });
    assert.ok(triangles<=1550);
    const frame=trackFrame('taipei',entry.at);
    const right=new Vector3().fromArray(frame.right);
    const frontage = temple.localToWorld(new Vector3(0,0,1)).sub(temple.localToWorld(new Vector3()));
    assert.ok(frontage.normalize().dot(right)>.9);
    const bounds=new Box3().setFromObject(makeLandmark('temple'));
    assert.ok(entry.offset-bounds.max.z*entry.scale>ROAD_LIMIT+20);
    assert.equal(roadObstacles('taipei').length,41);
  } finally { tour.dispose(); }
});

test('temple roof tiles and glowing paper lanterns match the market reference without adding a material batch',()=>{
  const temple=makeLandmark('temple');
  const eaves=temple.children.filter(o=>o.name==='taipei-swept-eave');
  const lanterns=temple.children.filter(o=>o.name==='taipei-temple-paper-lantern');
  const opaquePillars=temple.children.filter(o=>o.material===lanterns[0]?.material&&o.name!==lanterns[0]?.name);
  assert.equal(lanterns.length,4,'identify the original lantern shells for the paper glow');
  assert.ok(opaquePillars.length>=4,'keep lantern shells and painted pillars in the same material batch');
  assert.ok(eaves.every(o=>o.material.color.r>o.material.color.g&&o.geometry.hasAttribute('uv')),
    'terracotta tile slopes have roof-local positions');
  const marker=lanterns[0].geometry.attributes.uv;
  const pillarUv=opaquePillars[0].geometry.attributes.uv;
  assert.ok(Array.from({length:marker.count},(_,i)=>marker.getY(i)).every(v=>v>=2));
  assert.ok(Array.from({length:pillarUv.count},(_,i)=>pillarUv.getY(i)).every(v=>v<=1));
  const shader=()=>({uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
    fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'});
  const lit=shader(),tiled=shader();
  lanterns[0].material.onBeforeCompile(lit);
  eaves[0].material.onBeforeCompile(tiled);
  assert.match(lit.fragmentShader,/templePaperUv.y\s*>=\s*2.0/);
  assert.match(tiled.fragmentShader,/fwidth/);
  assert.equal(lit.uniforms.templeLanternTime,temple.userData.templeLanternTime);
});

test('temple lantern glow has one bounded clock and holds during reduced motion, Low and Endless',()=>{
 const scene=new Scene(), tour=createWorldTourScene(scene);
 try{
  const entry=WORLD_THEMES.taipei.landmarks.find(x=>x.kind==='temple');
  const sections=RACE_TRACKS.taipei.sections;
  tour.update('taipei',entry.at,'high',sections,1.3);
  const temple=tour.landmarks().find(x=>x.userData.entry===entry), clock=temple.userData.templeLanternTime;
  assert.equal(clock.value,1.3);
  tour.update('taipei',entry.at,'medium',sections,13);
  assert.equal(clock.value,13);
  for (const [tier,reduced,endless] of [['high',true,false],['low',false,false],['high',false,true]]){
    tour.update('taipei',entry.at,tier,sections,25,reduced,endless);
    assert.equal(clock.value,0);
  }
 }finally{tour.dispose();}
});

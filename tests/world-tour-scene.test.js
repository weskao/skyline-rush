import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WORLD_THEMES, createWorldTourScene, blocksLandmark, landmarkSafePlan, detailPlan, roadObstacles } from '../src/world-tour-scene.js';
import { sceneryPlan, propParts, ROAD_CLEARANCE } from '../src/world-tour-scenery.js';
import { makeLandmark } from '../src/world-tour-landmarks.js';
import { RACE_TRACKS } from '../src/game.js';
import { trackLocalPosition } from '../src/track-paths.ts';
import { TOKYO_TRAIN } from '../src/tokyo-layout.ts';

const ids=['taipei','tokyo','alpine','coastal','cosmic'];
const expected={
  taipei:['office','gate','temple'],
  tokyo:['crossing','tower','railway'],
  alpine:['tunnel','railway','mountain'],
  coastal:['lighthouse','bridge','arch'],
  cosmic:['planet','cosmic-gate'],
};

test('Tokyo wet asphalt keeps the local reflection gain when the scene environment changes', () => {
  const scene = new THREE.Scene(), room = new THREE.Texture(), asphalt = new THREE.MeshStandardMaterial();
  scene.environment = room;
  const tour = createWorldTourScene(scene);
  try {
    scene.environment = new THREE.Texture();
    scene.environmentIntensity = .42;
    tour.detailedLook.pave(asphalt);
    assert.equal(asphalt.envMap, room);
    assert.ok(asphalt.envMapIntensity < scene.environmentIntensity);
    assert.equal(scene.environmentIntensity, .42);
    tour.detailedLook.pave(null);
    assert.notEqual(tour.road.material, asphalt);
    scene.environment.dispose();
  } finally {
    tour.dispose();
    asphalt.dispose();
    room.dispose();
  }
});

test('Tokyo sprint mounts both shortcut roads before the entrances at every graphics tier', () => {
  const scene = new THREE.Scene();
  const tour = createWorldTourScene(scene);
  try {
    for (const quality of ['low', 'medium', 'high', 'ultra']) {
      for (const [id, entrance] of [['A', 1900], ['B', 7160]]) {
        tour.update('tokyo', entrance, quality, RACE_TRACKS.tokyo.sections);
        const road = scene.getObjectByName('Tokyo shortcut ' + id);
        assert.ok(road?.isMesh && road.parent.visible, `Missing shortcut ${id} at ${quality}`);
        assert.ok(road.geometry.getIndex().count > 0);
        assert.equal(road.material[0], tour.road.material);
      }
    }
    tour.update('taipei', 1900, 'high', RACE_TRACKS.taipei.sections);
    assert.equal(scene.getObjectByName('Tokyo shortcut A').parent.visible, false);
  } finally {
    tour.dispose();
  }
});

test('Tokyo streams shortcut details by world proximity and restores them on approach, deck and rejoin', () => {
  const scene = new THREE.Scene(), tour = createWorldTourScene(scene);
  const sections = RACE_TRACKS.tokyo.sections;
  try {
    tour.update('tokyo', 34.5, 'medium', sections, 0, false, false, 0, true);
    const shortcutA = scene.getObjectByName('Tokyo shortcut A');
    const shortcutB = scene.getObjectByName('Tokyo shortcut B');
    const drawsTrim = mesh => mesh.geometry.drawRange.count > mesh.geometry.groups[0].count;
    assert.ok(!drawsTrim(shortcutA), 'skip distant backstreet trim and preserve its pavement');
    assert.ok(!drawsTrim(shortcutB), 'skip distant viaduct trim and preserve its pavement');
    assert.equal(shortcutA.geometry.drawRange.count, shortcutA.geometry.groups[0].count);
    assert.equal(shortcutB.geometry.drawRange.count, shortcutB.geometry.groups[0].count);
    for (const quality of ['low', 'medium', 'high', 'ultra']) {
      for (const distance of [1870, 2300, 2890]) {
        tour.update('tokyo', distance, quality, sections, 0, false, false, 0, true);
        assert.ok(drawsTrim(shortcutA), `backstreet detail at ${distance} m on ${quality}`);
      }
      for (const distance of [7160, 7600, 8130]) {
        tour.update('tokyo', distance, quality, sections, 0, false, false, 0, true);
        assert.ok(drawsTrim(shortcutB), `viaduct detail at ${distance} m on ${quality}`);
      }
      tour.update('tokyo', 34.5, quality, sections, 0, false, false, 0, true);
      assert.equal(drawsTrim(shortcutA), quality !== 'medium', `starting view on ${quality}`);
      assert.equal(drawsTrim(shortcutB), quality !== 'medium', `starting view on ${quality}`);
    }
    tour.update('tokyo', 34.5, 'medium', sections);
    assert.ok(drawsTrim(shortcutA), 'the preview keeps the full backstreet');
    assert.ok(drawsTrim(shortcutB), 'the preview keeps the full mesh');
  } finally {
    tour.dispose();
  }
});

test('hero architecture is present and distinguishable across all five locations',()=>{
 for(const id of ids){
  const theme=WORLD_THEMES[id];
  assert.deepEqual(new Set(theme.landmarks.map(x=>x.kind)),new Set(expected[id]),id);
  const landmarkAt=theme.landmarks.map(x=>x.at);
  assert.equal(new Set(landmarkAt).size,landmarkAt.length);
  for(const item of theme.landmarks){
   assert.ok(item.at>0&&item.at<RACE_TRACKS[id].length);
   const group=makeLandmark(item.kind,theme);
   assert.equal(group.userData.landmarkKind,item.kind);
   const meshCount=group.children.filter(x=>x.isMesh).length;
   assert.ok(meshCount>=6,`${id} ${item.kind} lacks detail: ${meshCount} meshes`);
   for(const mesh of group.children){
    assert.ok(mesh.position.toArray().every(Number.isFinite));
    assert.ok(mesh.scale.toArray().every(Number.isFinite));
   }
  }
 }
 const office=makeLandmark('office',WORLD_THEMES.taipei);
 const tokyo=makeLandmark('tower',WORLD_THEMES.tokyo);
 assert.ok(office.children.length>95,'Presidential Office needs repeated windows and brick courses');
 assert.ok(tokyo.children.length>50,'Tokyo Tower needs open lattice and observation decks');
});

test('the Taipei Presidential Office presents its front facade along the race approach', () => {
  const scene = new THREE.Scene();
  const visual = createWorldTourScene(scene);
  const track = RACE_TRACKS.taipei;
  try {
    for (const endless of [false, true]) {
      for (const distance of [950, 1100, 1240, 1330]) {
        visual.update('taipei', distance, 'low', track.sections, 0, false, endless);
        scene.updateMatrixWorld(true);
        const office = visual.landmarks().find(hero => hero.userData.landmarkKind === 'office');
        const front = office.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
        const position = office.getWorldPosition(new THREE.Vector3());
        for (const lane of [-6, 0, 6]) {
          const eye = new THREE.Vector3(...trackLocalPosition('taipei', distance - 8, lane, 2.5, distance, endless));
          const facing = front.dot(eye.sub(position).setY(0).normalize());
          assert.ok(facing > .9, `Taipei at ${distance} m, lane ${lane}, endless=${endless}: facade alignment ${facing.toFixed(2)}`);
        }
      }
    }
  } finally {
    visual.dispose();
  }
});

test('shared scenery system renders five real road meshes, boost hoops and quality budgets',()=>{
 const scene=new THREE.Scene(),visual=createWorldTourScene(scene);
 const world=scene.getObjectByName('World Tour authored scenery');
 assert.ok(world);
 const geometry=world.getObjectByName('World Tour authored scenery').children.find(c=>c.isMesh);
 for(const id of ids){
  const t=RACE_TRACKS[id].sections.find(s=>s.type==='boost-tunnel');
  visual.update(id,t.from+28,'high',RACE_TRACKS[id].sections,1,false);
  assert.equal(world.visible,true);
  const boost=world.getObjectByName('Playable speed tunnel');
  assert.equal(boost.visible,true);
  assert.ok(boost.children.some(c=>c.visible));
  const road=world.children.find(c=>c.isMesh&&c.geometry.isBufferGeometry);
  assert.ok(road);
  const data=road.geometry.attributes.position.array;
  assert.ok([...data].every(Number.isFinite),`${id} road geometry has NaN`);
  visual.update(id,t.from+28,'low',RACE_TRACKS[id].sections,1,true);
  assert.ok(boost.children.filter(c=>c.name.startsWith('Energy hoop') && c.visible).length<=8,
    'low quality must cut energy hoops; instanced glass panels are separate objects');
 }
 visual.hide();assert.equal(world.visible,false);
 visual.dispose();assert.ok(!scene.children.includes(world));
});
test('landmark approaches keep every roadside prop; blockers move or shrink',()=>{
  for(const id of ids)for(const low of [false,true]){
    const blocks=item=>WORLD_THEMES[id].landmarks.some(l=>blocksLandmark(id,l,item));
    let moved=0;
    for(let chunk=0;chunk<=Math.ceil(RACE_TRACKS[id].length/120);chunk++){
      const plan=sceneryPlan(id,chunk,low),safe=landmarkSafePlan(id,chunk,low);
      assert.equal(safe.length,plan.length,id+' chunk '+chunk+' lost props');
      safe.forEach((item,i)=>{
        if(!blocks(plan[i]))return assert.deepEqual(item,plan[i]);
        if(item.size<plan[i].size)return assert.equal(item.distance,plan[i].distance);
        assert.ok(!blocks(item),id+' moved prop still blocks');
        moved++;
      });
    }
    if(!low)assert.ok(moved>0,id+' never moves a blocker');
  }
});
test('roadside props may reach into the road as solid obstacles, never nearer the centre than ROAD_CLEARANCE',()=>{
  // Does any part of the prop reach within `limit` of the centre line?
  const reaches=(item,limit)=>propParts(item.kind).some(b=>
    item.side*item.offset+b.max.x*item.size>-limit&&item.side*item.offset+b.min.x*item.size<limit);
  let solidCount=0;
  for(const id of ids){
    for(let chunk=0;chunk<=Math.ceil(RACE_TRACKS[id].length/120);chunk++){
      const high=landmarkSafePlan(id,chunk),low=detailPlan(id,chunk,true);
      for(const item of high)assert.ok(!reaches(item,ROAD_CLEARANCE-1e-9),id+' '+item.kind+' @'+Math.round(item.distance)+' covers the centre lanes');
      // Low detail keeps every prop the simulation treats as solid: no invisible walls.
      // One named crown is not solid any more, it was sealed in the underpass wall (track-atlas-taipei-wall-clearance.test.js).
      const sealed=item=>id==='taipei'&&item.kind==='banyan'&&Math.round(item.distance)===2864;
      const obstacles=high.filter(item=>reaches(item,11.05)&&!sealed(item)); // ROAD_LIMIT + car half width
      solidCount+=obstacles.length;
      for(const item of obstacles)assert.ok(low.some(l=>l.distance===item.distance&&l.side===item.side&&l.kind===item.kind),id+' low detail hides a solid '+item.kind);
    }
    // Parts standing on Tokyo's rail deck are 5.47 m above the road: the lanes under them stay open (tests/tokyo-rail-deck.test.js).
    for(const p of roadObstacles(id))assert.ok(p.bottom===TOKYO_TRAIN.height||p.left>=ROAD_CLEARANCE-1e-9||p.right<=-ROAD_CLEARANCE+1e-9,id+' obstacle reaches the centre lanes');
  }
  assert.ok(roadObstacles('tokyo').filter(p=>p.bottom===TOKYO_TRAIN.height).every(p=>p.kind==='train'&&p.right<=-1),'only the train stands on the deck, leaving the other track open');
  assert.ok(solidCount>40,'solid props were checked against low detail');
  assert.ok(roadObstacles('tokyo').some(p=>p.kind==='train'&&p.bottom<1),'Tokyo trains stay in the road as obstacles');
});

// Counting trig calls is a deterministic stand-in for timing: every centreline sample costs two or more.
function trigCalls(run){
  const {sin,cos}=Math;let n=0;
  Math.sin=x=>(n++,sin(x));Math.cos=x=>(n++,cos(x));
  try{run();}finally{Math.sin=sin;Math.cos=cos;}
  return n;
}
test('a road rebuild samples each row of the centreline once, not once per lane mark',()=>{
  const tour=createWorldTourScene(new THREE.Scene());
  tour.update('taipei',1200.5);
  // Taipei costs two trig calls per sample; 139 rows x 24 samples is the budget (was ~69 samples a row).
  const calls=trigCalls(()=>tour.update('taipei',1212.5));
  assert.ok(calls<=139*24*2+200,`road rebuild made ${calls} trig calls`);
  assert.ok(trigCalls(()=>tour.update('taipei',1213))<20,'staying inside a 12 m sector rebuilds nothing');
});
test('the rebuilt road ribbon still sits on the shared centreline on every World Tour road',()=>{
  const scene=new THREE.Scene(),tour=createWorldTourScene(scene);
  const group=scene.getObjectByName('World Tour authored scenery');
  const road=group.getObjectByName('World Tour road ribbon');
  assert.ok(road?.isMesh);
  assert.equal(road.geometry.attributes.position.count,(139+12)*2,'reserve 144m of apron without a separate road mesh');
  for(const id of ids){
    tour.update(id,1213);
    const origin=1212,start=origin-160,positions=road.geometry.attributes.position.array;
    for(const i of [0,40,138])for(const side of [0,1]){
      const expected=trackLocalPosition(id,start+i*12,side?12:-12,0,origin).map(Math.fround);
      assert.deepEqual([...positions.slice((i*2+side)*3,(i*2+side)*3+3)],expected,`${id} row ${i}`);
    }
  }
});


test('World Tour scenery skips CourseGraph destinations without creating legacy assets', () => {
  const scene = new THREE.Scene(), visual = createWorldTourScene(scene);
  const root = scene.getObjectByName('World Tour authored scenery');
  try {
    visual.update('taipei', 1500, 'low', RACE_TRACKS.taipei.sections);
    assert.equal(root.visible, true);
    for (const id of ['dune-tempest', 'skyfall-archipelago']) {
      assert.doesNotThrow(() => visual.update(id, 0, 'low', []), id);
      assert.equal(root.visible, false, `${id} must use CourseGraph scenery, not World Tour props`);
    }
    visual.update('tokyo', 1500, 'low', RACE_TRACKS.tokyo.sections);
    assert.equal(root.visible, true, 'classic World Tour scenery must recover after switching back');
  } finally { visual.dispose(); }
});

test('both Tokyo charge tunnels show energy hoops at low and high graphics without leaking to distant roads',()=>{
 const scene=new THREE.Scene(),visual=createWorldTourScene(scene);
 const world=scene.getObjectByName('World Tour authored scenery');
 const boost=world.getObjectByName('Playable speed tunnel');
 const tunnels=RACE_TRACKS.tokyo.sections.filter(s=>s.type==='boost-tunnel');
 try{
  for(const quality of ['low','high'])for(const t of tunnels){
   visual.update('tokyo',t.from+80,quality,RACE_TRACKS.tokyo.sections,0,false);
   assert.equal(boost.visible,true,`Tokyo ${t.from}m charge tunnel absent at ${quality} graphics`);
   assert.ok(boost.children.some(c=>c.visible),'energy geometry must exist');
  }
  visual.update('tokyo',7150,'high',RACE_TRACKS.tokyo.sections,0,false);
  assert.equal(boost.visible,false,'no energy tunnel appears between the two charge sectors');
 }finally{visual.dispose();}
});

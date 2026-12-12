import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Raycaster, Scene, Vector3 } from 'three';
import { makeLandmark } from '../src/world-tour-landmarks.js';
import { createWorldTourScene, roadObstacles, WORLD_THEMES } from '../src/world-tour-scene.js';
import { ROAD_LIMIT, RACE_TRACKS } from '../src/game.js';
import { trackPoint } from '../src/track-paths.ts';
import { terrainHeight, TERRAIN_VISTAS } from '../src/world-tour-terrain-profile.js';
import { coastalHeadlandTints } from "../src/coastal-windward-headland.ts";
import { createSceneryKit } from "../src/world-tour-scenery.js";

test('Coastal lighthouse uses an attached keeper wing, wraparound balcony and real approach steps',()=>{
  const beacon=makeLandmark('lighthouse');
  beacon.updateMatrixWorld(true);
  const wing=beacon.children.find(o=>o.name==='atlas-keeper-house');
  assert.ok(wing);
  const bounds=new Box3().setFromObject(wing);
  assert.ok(bounds.min.y>0 && bounds.max.y>9);
  assert.ok(bounds.min.x<13 && bounds.max.x>34);
  const posts=beacon.children.filter(o=>o.name==='atlas-balcony');
  assert.equal(posts.length,12);
  assert.ok(posts.some(p=>p.position.x>5)&&posts.some(p=>p.position.x< -5));
  assert.ok(posts.some(p=>p.position.z>5)&&posts.some(p=>p.position.z< -5));
  const groundAt=z=>new Raycaster(new Vector3(0,6,z),new Vector3(0,-1,0)).intersectObject(beacon)[0].point.y;
  assert.ok(groundAt(13.2)>groundAt(14.2));
  assert.ok(groundAt(14.2)>groundAt(15.2));
});

test('the quality-independent coastal landmark stays beyond the race and has no extra draw pass',()=>{
  const scene=new Scene(), tour=createWorldTourScene(scene), kit=createSceneryKit();
  try {
    const entry=WORLD_THEMES.coastal.landmarks.find(x=>x.kind==='lighthouse');
    const geometry=new Box3().setFromObject(makeLandmark('lighthouse'));
    assert.ok(entry.offset-geometry.max.z*entry.scale>ROAD_LIMIT+30);
    for(const tier of ['low','medium','high']){
      tour.update('coastal',entry.at,tier,RACE_TRACKS.coastal.sections,0,true);
      const lighthouse=tour.landmarks().find(x=>x.userData.entry===entry);
      assert.ok(lighthouse.visible);
      scene.updateMatrixWorld(true);
      const mounted=new Box3().setFromObject(lighthouse), origin=trackPoint('coastal',entry.at);
      for(let s=0;s<=RACE_TRACKS.coastal.length;s+=10){
        const p=trackPoint('coastal',s), x=p.x-origin.x, z=p.z-origin.z;
        const dx=Math.max(mounted.min.x-x,0,x-mounted.max.x), dz=Math.max(mounted.min.z-z,0,z-mounted.max.z);
        assert.ok(Math.hypot(dx,dz)>ROAD_LIMIT+15,'enlarged lighthouse remains clear of the full course at '+s);
      }
      const terrain=[12,13,14,15].map(chunk=>kit.terrain('coastal',chunk,tier==='low',false,null,true,true));
      const offset=new Vector3(origin.x,origin.y,origin.z);
      const down=new Vector3(0,-1,0);
      for(const x of [-12,43])for(const z of [-12,12]){
        const ray=new Raycaster(lighthouse.localToWorld(new Vector3(x,16,z)).add(offset),down);
        const hit=ray.intersectObjects(terrain,true)[0];
        assert.ok(hit,`${tier}: lighthouse platform must be over the headland`);
        const ground=lighthouse.worldToLocal(hit.point.sub(offset)).y;
        const upper=tier==='low'||x<0?.55:3.1; // The detailed keeper's outer wall backs onto rising rock.
        assert.ok(ground>=-.85 && ground<=upper,`${tier}: platform joins the bank at ${ground}`);
      }
      let count=0,triangles=0;
      lighthouse.traverse(o=>{
        if(!o.isMesh)return;
        count++;
        assert.ok(o.material.depthWrite&&!o.material.transparent);
        triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      });
      assert.equal(count,5);
      assert.ok(triangles<=1050);
    }
    assert.deepEqual(roadObstacles('coastal'),[]);
  } finally { tour.dispose(); kit.dispose(); }
});

test('lighthouse approach opens the upper inshore bluff without lowering the driving shoulder',()=>{
  const left=terrainHeight('coastal',1540,-1,92);
  assert.ok(left>7&&left<14,'reduce the upper bluff that masks the existing beacon');
  const adjacent=terrainHeight('coastal',1240,-1,92);
  assert.ok(adjacent>14,'unaffected cliffs keep their authored height');
  assert.ok(Math.abs(terrainHeight('coastal',1540,-1,15)+1)<.21);
  assert.ok(terrainHeight('coastal',1540,1,92)<-17);
  for(const end of [1340,1700]){
    const a=terrainHeight('coastal',end-.01,-1,92),b=terrainHeight('coastal',end+.01,-1,92);
    assert.ok(Math.abs(a-b)<.02,'the opening blends continuously at each streaming boundary');
  }
});

test('only the finite inshore lighthouse bank picks up weathered ochre and olive bands', () => {
  const from = 1140, to = 1990, step = 5, rows = (to-from)/step+1;
  const paint = coastalHeadlandTints(from,to,-1,rows,true);
  for (const other of [coastalHeadlandTints(from,to,1,rows,true), coastalHeadlandTints(from,to,-1,rows,false)]) {
    assert.ok(other.array.every(value => value === 1), 'sea side and Endless stay unchanged');
  }
  const colors = [];
  for (let s = from; s <= to; s += step) {
    const i = (s-from)/step*4;
    const sample = n => Array.from(paint.array.slice(n*3,n*3+3));
    assert.deepEqual(sample(i), [1,1,1], 'do not tint the driving shoulder');
    if (s <= 1260 || s >= 1850) {
      for (let ring = 1; ring < 4; ring++) assert.deepEqual(sample(i+ring),[1,1,1]);
    }
    if (s >= 1390 && s <= 1700) colors.push(sample(i+1),sample(i+2),sample(i+3));
  }
  assert.ok(colors.some(([r,g]) => r/g>1.2 && g>.64),'warm exposed stone');
  assert.ok(colors.some(([r,g,b]) => g>r && b<.62),'olive turf at the brow');
  assert.ok(colors.some(([,g]) => g<.57),'dark creases below the stone ribs');
  const before = coastalHeadlandTints(1440,1560,-1,13,true);
  const after = coastalHeadlandTints(1560,1680,-1,25,true);
  assert.deepEqual(before.array.slice(-12),after.array.slice(0,12),'quality and tile seams match');
});

test('short-range stone grain stays on the finite inshore cape and retains one packed bank mesh', () => {
  const kit=createSceneryKit();
  try {
    const [cape, other, low, endless]=[
      kit.terrain('coastal',12,false,false,null,true,true),
      kit.terrain('coastal',17,false,false,null,true,true),
      kit.terrain('coastal',12,true,false,null,true,true),
      kit.terrain('coastal',12,false,true,null,true,false),
    ];
    const [mesh]=cape.children;
    assert.equal(cape.children.length,1);
    const base=other.children[0].geometry;
    assert.ok(mesh.geometry.index.count>base.index.count);
    assert.deepEqual(mesh.geometry.index.array.slice(0,base.index.count),base.index.array,
      'retain every existing terrain face, and append the new ledge');
    const {array: mask}=mesh.geometry.getAttribute('coastalRelief');
    const n=base.getAttribute('position').count/2;
    assert.ok(mask.slice(0,n).some(weight=>weight>.5));
    assert.ok(mask.slice(n,2*n).every(weight=>weight===0));
    assert.ok(mask.slice(0,n).every((weight,i)=>i%4 || weight===0));
    for(const control of [other, low, endless]) {
      assert.ok(!control.children[0].geometry.hasAttribute('coastalRelief'));
    }
  } finally { kit.dispose(); }
});

test('the keeper compound has continuous physical terrain under its back half in the finite race', () => {
  const scene = new Scene(), tour = createWorldTourScene(scene), kit = createSceneryKit();
  const station = 1630, origin = trackPoint('coastal', station);
  const banks = [12,13,14,15].map(c=>kit.terrain('coastal',c,false,false,null,true,true));
  try {
    tour.update('coastal',station,'high',RACE_TRACKS.coastal.sections,0,false,true);
    scene.updateMatrixWorld(true);
    const lighthouse = tour.landmarks().find(o=>o.userData.entry.kind==='lighthouse');
    const original = lighthouse.getWorldPosition(new Vector3()).y;
    assert.ok(Math.abs(original)<.0001,'Endless preserves the original mount');
    tour.update('coastal',station,'high',RACE_TRACKS.coastal.sections,0,false);
    scene.updateMatrixWorld(true);
    const elevated = lighthouse.getWorldPosition(new Vector3()).y;
    assert.ok(elevated-original>=9 && elevated-original<=11,'raise the finite detailed compound above the obscuring bank');
    for (const x of [-9, 8, 25, 41]) for (const z of [-10, -5, 0, 7, 11]) {
      const floor=lighthouse.localToWorld(new Vector3(x,-.85,z));
      const world=floor.add(new Vector3(origin.x,origin.y,origin.z));
      const ray=new Raycaster(world.clone().add(new Vector3(0,80,0)),new Vector3(0,-1,0));
      const [hit]=ray.intersectObjects(banks,true);
      assert.ok(hit,`inland terrain supports the deck at local (${x}, ${z})`);
      assert.ok(hit.point.y >= world.y-.35 && hit.point.y <= world.y+(x>36?9:4.2),
        `rock must meet the underside without burying the keeper house at (${x}, ${z}): ${hit.point.y-world.y} m`);
    }
  } finally { tour.dispose(); kit.dispose(); }
});

test('the lighthouse approach has a low inland terrace with no road-edge discontinuity',()=>{
  const [vista] = TERRAIN_VISTAS.coastal;
  const near = (vista.from + vista.to) / 2;
  assert.ok(terrainHeight('coastal',near,-1,92)<13,'the outer bank stays below the keeper-wing sightline');
  assert.ok(terrainHeight('coastal',near,1,92)<0,'the opposite bank still falls toward the sea');
  for (const edge of [vista.from,vista.to]) {
    assert.ok(Math.abs(terrainHeight('coastal',edge-.01,-1,92)-terrainHeight('coastal',edge+.01,-1,92))<.02);
  }
});

test('collapsed cape terrace endpoints inherit the adjoining bank normal', () => {
  const kit=createSceneryKit();
  try {
    for(const chunk of [12,14]){
      const [mesh]=kit.terrain('coastal',chunk,false,false,null,true,true).children;
      const geometry=mesh.geometry, normal=geometry.getAttribute('normal');
      const indices=new Set(geometry.index.array);
      const unused=Array.from({length:normal.count},(_,i)=>i).filter(i=>!indices.has(i));
      assert.ok(unused.length>0,'retain the terrace topology and shared row layout');
      const cap=normal.count-44;
      for(const i of unused) {
        const bank=Math.floor((i-cap)/4)*4+3;
        assert.deepEqual([normal.getX(i),normal.getY(i),normal.getZ(i)],
          [normal.getX(bank),normal.getY(bank),normal.getZ(bank)]);
      }
    }
  } finally { kit.dispose(); }
});

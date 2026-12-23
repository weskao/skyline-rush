import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Raycaster,Scene,Vector3} from 'three';
import {makeLandmark} from '../src/world-tour-landmarks.js';
import {createWorldTourScene,WORLD_THEMES,roadObstacles,detailPlan} from '../src/world-tour-scene.js';
import {RACE_TRACKS,ROAD_LIMIT} from '../src/game.js';
import {isSolidProp,sceneryPlan} from '../src/world-tour-scenery.js';
import { withoutStreetTrees } from './helpers/taipei-street-trees.js';

test('Taipei gate has a real recessed stone arch, swept roof and low apron off the road',()=>{
  const gate=makeLandmark('gate');
  gate.updateMatrixWorld(true);
  const entry=gate.children.find(x=>x.name==='taipei-gate-portal');
  const eaves=gate.children.filter(x=>x.name==='taipei-gate-roof');
  const apron=gate.children.filter(x=>x.name==='taipei-gate-step');
  assert.ok(entry?.isMesh);
  assert.equal(eaves.length,2);
  assert.equal(eaves[0].geometry,eaves[1].geometry);
  assert.equal(apron.length,3);
  const depth=(x,y)=>new Raycaster(new Vector3(x,y,60),new Vector3(0,0,-1)).intersectObject(gate)[0].distance;
  assert.ok(depth(0,5)>depth(12,5)+10);
  assert.ok(new Box3().setFromObject(apron[0]).max.y<1.5);
  assert.ok(eaves[0].material.color.getHexString().startsWith('9'));
  const bounds=new Box3().setFromObject(gate);
  const anchor=WORLD_THEMES.taipei.landmarks.find(x=>x.kind==='gate');
  assert.ok(anchor.offset-bounds.max.z*anchor.scale>ROAD_LIMIT+20);
  const scene = new Scene(), tour = createWorldTourScene(scene);
  try{
    tour.update('taipei',anchor.at,'high',RACE_TRACKS.taipei.sections);
    const mounted=tour.landmarks().find(x=>x.userData.entry===anchor);
    assert.ok(mounted.visible);
    let meshes=0;
    mounted.traverse(node=>{ if(node.isMesh){meshCount(node);meshes++;} });
    assert.equal(meshes,6);
    assert.equal(roadObstacles('taipei').length,40);
  }finally{tour.dispose();}
});
const meshCount=node=>assert.ok(node.material.depthWrite && !node.material.transparent);

test('city gate approach moves only two non-solid shelters, preserving original setbacks and prop counts',()=>{
  const start=sceneryPlan('taipei',16), after=withoutStreetTrees(detailPlan('taipei',16,'high'),start);
  assert.equal(after.length,start.length);
  const changed=[];
  for(const [i,was] of start.entries()){
    const now=after[i];
    if(now.side===was.side && now.offset===was.offset && now.distance===was.distance)continue;
    changed.push(Math.round(was.distance));
    assert.equal(now.kind,'bus-stop');
    assert.equal(was.kind,now.kind);
    assert.equal(now.offset,was.offset);
    assert.ok(!isSolidProp(was) && !isSolidProp(now));
  }
  assert.deepEqual(changed.sort((a,b)=>a-b),[1943,1964]);
});

test('Taipei city gate has staggered mortar on the front and both side walls without filling the portal',()=>{
  const gate=makeLandmark('gate');
  const stone=gate.children.find(x=>x.name==='atlas-masonry');
  assert.ok(stone?.isMesh);
  const p=stone.geometry.getAttribute('position');
  assert.ok(stone.geometry.index.count<=1500);
  assert.equal(stone.geometry.getAttribute('uv').count,p.count);
  const normals=stone.geometry.getAttribute('normal');
  const contains=(fn)=>Array.from({length:p.count},(_,i)=>i).some(i=>fn(p.getX(i),p.getY(i),p.getZ(i),normals.getX(i),normals.getZ(i)));
  assert.ok(contains((x,y,z,nx,nz)=>Math.abs(x)<22&&y>1&&z>7.5&&nz>.9));
  for(const side of [-1,1])assert.ok(contains((x,y,z,nx)=>x*side>23&&y>1&&nx*side>.9));
  assert.equal(contains((x,y,z)=>Math.abs(x)<6),false,'mortar does not close the arch');
});

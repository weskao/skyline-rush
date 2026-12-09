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

import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Scene} from 'three';
import {makeLandmark} from '../src/world-tour-landmarks.js';
import {createWorldTourScene,roadObstacles,WORLD_THEMES} from '../src/world-tour-scene.js';
import {RACE_TRACKS,ROAD_LIMIT} from '../src/game.js';

test('Cosmic flight gate has the same readable ring and braced structure from both sides',()=>{
  const gate=makeLandmark('cosmic-gate');
  const rings=gate.children.filter(x=>x.name==='cosmic-flight-guide-ring');
  const braces=gate.children.filter(x=>x.name==='cosmic-flight-gate-back-brace');
  assert.equal(rings.length,2);
  assert.equal(rings[0].geometry,rings[1].geometry);
  assert.equal(rings[0].material,rings[1].material);
  assert.notEqual(rings[0].position.z,rings[1].position.z);
  assert.equal(braces.length,4);
  assert.ok(braces.some(x=>x.position.z>0) && braces.some(x=>x.position.z<0));
  const bounds=new Box3().setFromObject(gate), place=WORLD_THEMES.cosmic.landmarks.find(x=>x.kind==='cosmic-gate');
  assert.ok(place.offset-Math.max(-bounds.min.z,bounds.max.z)*place.scale>ROAD_LIMIT+30);
  const before=roadObstacles('cosmic').length;
  const scene=new Scene(), tour=createWorldTourScene(scene);
  try{
    tour.update('cosmic',place.at,'high',RACE_TRACKS.cosmic.sections);
    const landmark=tour.landmarks().find(x=>x.userData.entry===place);
    let draws=0;
    landmark.traverse(x=>{
      if(!x.isMesh)return;
      draws++; assert.ok(x.material.depthWrite&&!x.material.transparent);
    });
    assert.equal(draws,4);
    assert.equal(roadObstacles('cosmic').length,before);
  } finally {tour.dispose();}
});

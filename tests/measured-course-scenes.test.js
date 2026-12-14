import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { warmupShaders } from '../src/shader-warmup.ts';
import { stormlineLightningEnvelope } from '../src/courses/stormline-lightning.ts';
import { MEASURED_COURSE_IDS, createMeasuredCourseScenes } from '../src/measured-course-scenes.ts';

test('Measured course race scenes mount lazily, one at a time, and dispose', () => {
  assert.deepEqual([...MEASURED_COURSE_IDS].sort(), ['frostbite-canyon', 'monsoon-ruins', 'stormline-megacity', 'volcanic-crown']);
  const scene = new THREE.Scene();
  const scenes = createMeasuredCourseScenes(scene);
  scenes.update('coast', 0, 0, false);
  assert.equal(scene.children.length, 0, 'a classic track builds no course scene');
  scenes.update('monsoon-ruins', 100, 0, false);
  assert.equal(scene.children.length, 1);
  const monsoon = scene.children[0];
  assert.equal(monsoon.visible, true);
  scenes.update('volcanic-crown', 100, 0, false);
  assert.equal(scene.children.length, 1);
  assert.equal(monsoon.visible, false, 'switching tracks hides the previous course');
  assert.equal(monsoon.parent,null,'parked geometry must not be reachable by shader warmup');
  scenes.update('coast', 0, 0, false);
  assert.equal(scene.children.length,0,'a classic track detaches all measured course scenes');
  scenes.dispose();
  assert.equal(scene.children.length, 0, 'dispose removes every mounted course scene');
});

test('the shared scene wrapper passes visual tier and comfort through to Stormline', () => {
  const scene = new THREE.Scene(), scenes = createMeasuredCourseScenes(scene);
  const distance = 13_600;
  const peak = Array.from({ length: 500 }, (_,i) => i / 50).find(t => stormlineLightningEnvelope(t) > .7);
  assert.ok(peak > 0);
  for (const [reducedMotion, quality, visible] of [[false,'medium',false],[false,'high',true],[true,'high',false]]) {
    scenes.update('stormline-megacity', distance, peak, reducedMotion, quality);
    const effect = scene.getObjectByName('stormline:distant-lightning');
    assert.equal(effect?.visible, visible);
  }
  scenes.dispose();
});

test('parking a measured course releases GPU buffers once but keeps editable CPU geometry for re-entry', () => {
  const scene = new THREE.Scene(), measured = createMeasuredCourseScenes(scene);
  try {
    measured.update('monsoon-ruins', 1500, 10, false, 'high');
    const root = scene.getObjectByName('Monsoon Ruins race');
    const road = root.getObjectByName('monsoon-course-mud-road').geometry;
    const positions = road.getAttribute('position').array;
    const plants = root.getObjectByName('monsoon-mixed-rainforest-canopy');
    assert.ok(plants.isInstancedMesh);
    const plantMatrix = plants.instanceMatrix;
    let buffers = 0, instances = 0;
    road.addEventListener('dispose', () => buffers++);
    plants.addEventListener('dispose', () => instances++);
    measured.update('monsoon-ruins', 1500, 11, false, 'low');
    assert.deepEqual([buffers, instances], [0, 0], 'restarting, driving and changing quality keep the active buffers');
    measured.update('coast', 1500, 11, false);
    measured.update('coast', 1600, 12, false);
    assert.equal(root.visible, false);
    let parkedDuringWarmup = false;
    warmupShaders({setRenderTarget() {}, render(frame) {
      parkedDuringWarmup = Boolean(frame.getObjectByName('Monsoon Ruins race'));
    }}, scene, new THREE.PerspectiveCamera(), null);
    assert.equal(parkedDuringWarmup,false,'pipeline warmup cannot re-upload detached course buffers');
    assert.deepEqual([buffers, instances], [1, 1], 'unload the parked scene once, not on every inactive frame');
    measured.update('monsoon-ruins', 1500, 10, false, 'high');
    assert.equal(root, scene.getObjectByName('Monsoon Ruins race'));
    assert.equal(road.getAttribute('position').array, positions);
    assert.equal(plants.instanceMatrix, plantMatrix);
    assert.equal(root.visible, true);
    assert.deepEqual([buffers, instances], [1, 1], 're-entry uses existing CPU arrays to reupload');
  } finally {
    measured.dispose();
  }
});

test('Frostbite terrain is built only on a Frostbite visit and is not warmed when parked', () => {
  const scene=new THREE.Scene(), measured=createMeasuredCourseScenes(scene);
  const name='Frostbite Canyon race';
  try{
    measured.update('canyon',0,0,false,'high');
    assert.equal(scene.getObjectByName(name),undefined);
    measured.update('frostbite-canyon',6410,7,false,'high');
    const root=scene.getObjectByName(name);
    assert.ok(root?.visible);
    const terrain=root.getObjectByName('canyon-terrain'),base=terrain.geometry.attributes.position.array;
    const pylons=root.getObjectByName('shortcut-pylons'),matrices=pylons.instanceMatrix;
    const fog=root.getObjectByName('chasm-mist').children[0].material;
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'};
    fog.onBeforeCompile(shader,{});
    assert.equal(shader.uniforms.atlasFrostMistTime.value,7);
    let geometry=0, instances=0;
    terrain.geometry.addEventListener('dispose',()=>geometry++);
    pylons.addEventListener('dispose',()=>instances++);
    measured.update('frostbite-canyon',6460,11,true,'high');
    assert.equal(shader.uniforms.atlasFrostMistFlow.value,0);
    assert.deepEqual([geometry,instances],[0,0]);
    measured.update('canyon',0,0,false,'high');
    measured.update('canyon',1,0,false,'high');
    assert.equal(root.parent,null);
    warmupShaders({setRenderTarget(){},render(frame){
      assert.equal(frame.getObjectByName(name),undefined);
    }},scene,new THREE.PerspectiveCamera(),null);
    assert.deepEqual([geometry,instances],[1,1]);
    measured.update('frostbite-canyon',6410,8,false,'medium');
    assert.equal(scene.getObjectByName(name),root);
    assert.equal(terrain.geometry.attributes.position.array,base);
    assert.equal(pylons.instanceMatrix,matrices);
    assert.equal(shader.uniforms.atlasFrostMistTime.value,8);
  }finally{measured.dispose();}
});

test('the main world uses only the lazy measured-course owner for Frostbite scenery',()=>{
  const world=readFileSync(new URL('../src/world.js',import.meta.url),'utf8');
  assert.doesNotMatch(world,/\bcreateFrostbiteRaceScene\b|\bfrostbiteScene\b/,
    'a direct Frostbite instance uploads a second course even when Coast is active');
  assert.match(world,/measuredScenes\s*=\s*createMeasuredCourseScenes\(scene\)/);
  assert.match(world,/measuredScenes\.update\(endlessActive \? '' : trackId, distance, time, reducedMotion/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { warmupShaders } from '../src/shader-warmup.ts';
import { stormlineLightningEnvelope } from '../src/courses/stormline-lightning.ts';
import { MEASURED_COURSE_IDS, createMeasuredCourseScenes } from '../src/measured-course-scenes.ts';

test('Stormline, Volcanic and Monsoon race scenes mount lazily, one at a time, and dispose', () => {
  assert.deepEqual([...MEASURED_COURSE_IDS].sort(), ['monsoon-ruins', 'stormline-megacity', 'volcanic-crown']);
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

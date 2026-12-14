import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { createCircuitScene } from '../src/circuit-scene.ts';
import { CIRCUIT_LENGTH } from '../src/circuit-track.ts';
import { orientTokyoRailChase } from '../src/race-camera.ts';
import { createRace } from '../src/game.js';
import { createCoastalTourWater } from '../src/coastal-tour-water.ts';

test('Harbor builds its two shore layers only on entry and reuses the complete loop across laps', () => {
  const scene = new Scene();
  const circuit = createCircuitScene(scene);
  const root = scene.getObjectByName('Harbor Circuit');
  assert.ok(root);
  assert.equal(root.children.length, 0);
  circuit.update(150);
  const sea = root.getObjectByName('Harbor rocky waterfront sea');
  const rocks = root.getObjectByName('Harbor rocky waterfront rocks');
  assert.equal(sea?.geometry.index.count / 3, 1536);
  assert.equal((rocks?.geometry.index?.count ?? rocks?.geometry.attributes.position.count) / 3, 960);
  assert.equal(sea.material.map, null);
  assert.equal(rocks.material.map, null);
  const position = root.position.toArray();
  const beacon = circuit.landmarks()[0];
  circuit.hide();
  circuit.update(CIRCUIT_LENGTH + 150);
  assert.deepEqual(root.position.toArray(), position);
  assert.strictEqual(root.getObjectByName('Harbor rocky waterfront sea'), sea);
  assert.strictEqual(circuit.landmarks()[0], beacon);
  circuit.dispose();
  circuit.dispose();
  assert.equal(scene.children.length, 0);
});

test('Harbor service berths are a single lazy static mesh and do not mount on Low', () => {
  const scene = new Scene(), circuit = createCircuitScene(scene);
  const find = () => scene.getObjectByName('Harbor service berth silhouettes');
  circuit.update(1003, 'low');
  assert.equal(find(), undefined);
  const beacon = circuit.landmarks()[0];
  circuit.update(1003, 'high');
  const berths = find();
  assert.equal(berths.geometry.index.count, 444 * 3);
  assert.equal(berths.material.map, null);
  assert.equal(berths.castShadow, false);
  assert.equal(berths.receiveShadow, false);
  assert.equal(berths.userData.wharfParts.length, 37);
  assert.equal(berths.frustumCulled, true);
  assert.equal(berths.visible, true);
  circuit.update(1438, 'low');
  assert.equal(berths.visible, false);
  circuit.update(CIRCUIT_LENGTH + 1438, 'medium');
  assert.strictEqual(find(), berths);
  assert.strictEqual(circuit.landmarks()[0], beacon);
  assert.equal(berths.visible, true);
  let disposal = 0;
  berths.geometry.addEventListener('dispose', () => disposal++);
  circuit.dispose();
  circuit.dispose();
  assert.equal(disposal, 1);
});

test('Tokyo rail approach uses the launch sightline in landscape but does not move the ordinary road camera', () => {
  const section = createRace('tokyo', { mode: 'classic' }).sections.find(s => s.type === 'shortcut');
  assert.ok(section);
  const eyes = new Vector3(10, 2.5, 4);
  const go = launching => {
    const eye = eyes.clone();
    const strength = orientTokyoRailChase(eye, new Vector3(-3, .6, -20), new Vector3(), [1, 0, 0],
      [section], 2332.7333, .0792, 16 / 9, [0, 0, -1], false, launching, 6.1394, 67.12);
    return { strength, eye };
  };
  assert.equal(go(false).strength, 0);
  assert.deepEqual(go(false).eye.toArray(), eyes.toArray());
  assert.equal(go(true).strength, 1);
  assert.deepEqual(go(true).eye.toArray(), [-8, 1.7, 4]);
});

test('Coastal Horizon reuses one water material and freezes the wash clock for reduced motion', () => {
  const water = createCoastalTourWater();
  const material = water.mesh.material;
  const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>' };
  material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /slipwayWash/);
  water.style(false, false);
  water.animate(8, 12, 32, false);
  assert.equal(shader.uniforms.coastalSwellTime.value, 32);
  water.animate(8, 12, 50, true);
  assert.equal(shader.uniforms.coastalSwellTime.value, 0);
  assert.strictEqual(water.mesh.material, material);
  water.mesh.geometry.dispose();
  material.dispose();
});

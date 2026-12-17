import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { frameStats, PERF_WINDOW, drawnTriangles } from '../src/perf.ts';

test('drawn triangles count what the camera draws: visible, on its layers, within draw range, per group and instance', () => {
  const camera = new THREE.PerspectiveCamera(), car = new THREE.Group();
  const box = new THREE.BoxGeometry(); // 12 triangles, indexed, 6 groups
  car.add(new THREE.Mesh(box, new THREE.MeshBasicMaterial()));
  const ranged = new THREE.Mesh(box.clone(), new THREE.MeshBasicMaterial());
  ranged.geometry.setDrawRange(0, 9); // returns undefined, so it cannot be chained
  const halves = box.clone();
  halves.clearGroups(); halves.addGroup(0, 18, 0); halves.addGroup(18, 18, 1);
  const grouped = new THREE.Mesh(halves, [new THREE.MeshBasicMaterial(), Object.assign(new THREE.MeshBasicMaterial(), { visible: false })]);
  const instanced = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial(), 3);
  const hidden = new THREE.Mesh(box, new THREE.MeshBasicMaterial());
  hidden.visible = false;
  const offLayer = new THREE.Mesh(box, new THREE.MeshBasicMaterial());
  offLayer.layers.set(31); // garage-model.ts HIDDEN_LAYER: the procedural parts under a dressed GLB
  car.add(ranged, grouped, instanced, hidden, offLayer);
  // 12 + 3 (9 indices) + 6 (only the half whose material is visible) + 3 × 12
  assert.equal(drawnTriangles(car, camera), 12 + 3 + 6 + 36);
});

test('drawn triangles skip meshes the renderer frustum-culls, so an off-screen rival is not subtracted', () => {
  const camera = new THREE.PerspectiveCamera(), car = new THREE.Group();
  const box = new THREE.BoxGeometry(); // 12 triangles
  const ahead = new THREE.Mesh(box, new THREE.MeshBasicMaterial());
  ahead.position.z = -10; // the default camera looks down -z
  const behind = new THREE.Mesh(box, new THREE.MeshBasicMaterial());
  behind.position.z = 10;
  const unculled = new THREE.Mesh(box, new THREE.MeshBasicMaterial());
  unculled.position.z = 10;
  unculled.frustumCulled = false; // three.js draws it wherever it is
  car.add(ahead, behind, unculled);
  car.updateMatrixWorld(true);
  assert.equal(drawnTriangles(car, camera), 12 + 12);
});

test('drawn triangles include both main-camera passes for blended double-sided car parts', () => {
  const camera = new THREE.PerspectiveCamera(), car = new THREE.Group();
  const box = new THREE.BoxGeometry();
  const blended = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true });
  const single = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, forceSinglePass: true });
  const opaque = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const front = new THREE.MeshBasicMaterial({ transparent: true });
  const multi = box.clone();
  multi.clearGroups();
  multi.addGroup(0, 18, 0);
  multi.addGroup(18, 18, 1);
  multi.setDrawRange(6, 24);
  car.add(new THREE.InstancedMesh(box, blended, 2),
    new THREE.Mesh(box, single), new THREE.Mesh(box, opaque), new THREE.Mesh(box, front),
    new THREE.Mesh(multi, [blended, front]));
  // 2 instances × 12 × 2 passes, three single-pass boxes, and clipped groups of 4 × 2 + 4.
  assert.equal(drawnTriangles(car, camera), 96);
});

test('frame stats report nearest-rank p50 / p95 and the average frame rate', () => {
  const samples = [...Array(95).fill(16), ...Array(5).fill(40)];
  assert.deepEqual(frameStats(samples), { count: 100, p50: 16, p95: 16, fps: 58.1 });
  samples.push(40); // the 101st frame tips the 95th percentile into the slow frames
  assert.equal(frameStats(samples).p95, 40);
});

test('no samples is reported as empty, not as zero milliseconds', () => {
  assert.equal(frameStats([]), null);
});

test('the sampling window is the 20 seconds the device plan asks for', () => {
  assert.equal(PERF_WINDOW, 20);
});

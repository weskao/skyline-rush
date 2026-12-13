import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';
import { stormlineFrame, STORMLINE_TRACK } from '../src/courses/stormline-megacity-race.ts';

const edge = 'skyline-finish';
const make = (from, to, quality = 'medium', edgeId = edge) =>
  createStormlineChunk(edgeId, from, to, sampleStormlineRoad, quality);
const batch = (chunk, id = edge) => chunk.group.getObjectByName(`stormline:buildings:${id}`);
const collect = (chunk, id = edge) => {
  const inst = batch(chunk, id);
  if (!inst) return [];
  const start = inst.userData.substationFirstInstance ?? inst.count;
  const matrix = new THREE.Matrix4();
  return Array.from({ length: inst.count - start }, (_, i) => {
    inst.getMatrixAt(start + i, matrix);
    return [...matrix.elements];
  });
};
test('finale yards reuse the opaque tower batch and stay fixed across arbitrary streaming splits', () => {
  const length = stormlineRoadLength(edge);
  const whole = make(0, length), left = make(0, 388), right = make(388, length);
  const low = make(0, length, 'low'), opening = make(0, 500, 'medium', 'night-start');
  try {
    const matrix = collect(whole);
    assert.ok(matrix.length > 200 && matrix.length < 560);
    const orderedSet = entries => entries.map(entry => entry.join(',')).sort();
    assert.deepEqual(orderedSet([...collect(left), ...collect(right)]), orderedSet(matrix));
    assert.ok(collect(low).length > 110 && collect(low).length < matrix.length);
    assert.deepEqual(collect(low), matrix.slice(0, collect(low).length));
    assert.equal(collect(opening).length, 0);
    const landmark = batch(whole);
    assert.ok(landmark instanceof THREE.InstancedMesh);
    assert.equal(landmark.material.transparent, false);
    assert.equal(landmark.material.depthWrite, true);
    assert.ok(landmark.geometry instanceof THREE.BoxGeometry);
    assert.equal(whole.group.children.filter(o => o.isInstancedMesh).length, 1);
    let disposed = 0;
    landmark.geometry.addEventListener('dispose', () => disposed++);
    whole.dispose(); whole.dispose();
    assert.equal(disposed, 1);
  } finally { whole.dispose(); left.dispose(); right.dispose(); low.dispose(); opening.dispose(); }
});

test('substation matrix bounds keep grounded steel and fencing out of every ground lane and camera corridor', () => {
  const finale = [edge, 'final-interchange'].map(id => [id, make(0, stormlineRoadLength(id), 'medium', id)]);
  const samples = Array.from({length: Math.floor(STORMLINE_TRACK.length / 8) + 1}, (_, i) => stormlineFrame(i * 8).point);
  const p = new THREE.Vector3(), matrix = new THREE.Matrix4(), box = new THREE.Box3();
  try {
    let grounded = 0, lattice = 0;
    for (const [id, chunk] of finale) for (const elements of collect(chunk, id)) {
      matrix.fromArray(elements);
      box.makeEmpty();
      for (const x of [-.5,.5]) for (const y of [-.5,.5]) for (const z of [-.5,.5]) {
        p.set(x,y,z).applyMatrix4(matrix);
        box.expandByPoint(p);
        assert.ok(samples.every(s => (s.x - p.x) ** 2 + (s.z - p.z) ** 2 > 30 ** 2), `too close: ${p.toArray()}`);
      }
      if (box.min.y <= 0 && box.max.y > 1) grounded++;
      if (box.max.y > 25) lattice++;
    }
    assert.ok(grounded > 20);
    assert.ok(lattice >= 19);
  } finally { for (const [,chunk] of finale) chunk.dispose(); }
});

test('the real measured race toggles only the same cached substation instance prefix on Low', () => {
  const state = createStormlineRaceScene(new THREE.Scene());
  const withYard = [];
  state.group.traverse(o => { if(o.userData.substationFirstInstance !== undefined) withYard.push(o); });
  const full = withYard.map(m => ({ count:m.count, matrices:m.instanceMatrix.array, version:m.instanceMatrix.version, geometry:m.geometry, material:m.material, bounds:m.boundingSphere }));
  assert.ok(withYard.length >= 4);
  state.update(13600, 0, false, 'low');
  withYard.forEach((m, i) => {
    assert.ok(m.count > m.userData.substationFirstInstance && m.count < full[i].count);
    assert.equal(m.instanceMatrix.array, full[i].matrices);
    assert.equal(m.instanceMatrix.version, full[i].version);
    assert.equal(m.boundingSphere, full[i].bounds);
    assert.ok(m.boundingSphere.radius > 0);
    assert.equal(m.geometry, full[i].geometry);
    assert.equal(m.material, full[i].material);
  });
  state.update(13600, 0, false, 'medium');
  assert.deepEqual(withYard.map(m => m.count), full.map(m => m.count));
  state.update(13600, 0, false, 'high');
  assert.deepEqual(withYard.map(m => m.count), full.map(m => m.count));
  state.dispose();
});

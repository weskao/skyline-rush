import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad } from '../src/courses/stormline-course-graph.ts';

test('Stormline streetside details use the existing opaque city batch; low tier restores its original instances', () => {
  const edge = 's-boulevard', station = 168;
  const chunk = (from,to,quality) => createStormlineChunk(edge,from,to,sampleStormlineRoad,quality);
  const chunks = [chunk(120,300,'medium'), chunk(168,290,'high'), chunk(120,168,'high'), chunk(120,300,'low')];
  const [medium,shift,before,low] = chunks;
  const batch = c => c.group.getObjectByName('stormline:buildings:' + edge);
  try {
    const edit = batch(medium);
    assert.deepEqual(edit.userData.entryStreetsideStations,[station]);
    assert.deepEqual(batch(shift).userData.entryStreetsideStations,[station]);
    assert.equal(batch(before).userData.entryStreetsideStations,undefined);
    assert.equal(batch(low).userData.entryStreetsideStations,undefined);
    assert.equal(edit.material.transparent,false);
    assert.equal(edit.geometry.index.count/3,12);
    const first = edit.userData.entryStreetsideFirstInstance;
    const added = edit.count-first;
    assert.ok(added >= 6 && added <= 10, 'one light pod and its drain assembly have a bounded instance cost');
    const pose = sampleStormlineRoad(edge,station);
    const p = new Vector3(...pose.point), right = new Vector3(...pose.right);
    const matrix = new Matrix4(), other = new Matrix4(), corner = new Vector3();
    for (let i=0; i<added; i++) {
      edit.getMatrixAt(first+i,matrix);
      batch(shift).getMatrixAt(batch(shift).userData.entryStreetsideFirstInstance+i,other);
      assert.deepEqual(matrix.elements,other.elements);
      for (const x of [-.5,.5]) for (const y of [-.5,.5]) for (const z of [-.5,.5]) {
        corner.set(x,y,z).applyMatrix4(matrix).sub(p);
        assert.ok(Math.abs(corner.dot(right)) > 14, 'no assembly corner reaches the 13 m road half-width or rail');
      }
    }
    medium.setSubstationLow(true);
    assert.equal(edit.count,first);
    medium.setSubstationLow(false);
    assert.equal(edit.count,first+added);
  } finally { chunks.forEach(c=>c.dispose()); }
});

test('Stormline entry blocks between signal pods carry collector-only outlets outside the road', () => {
  const sites = { 'night-start': [252, 596, 950], 's-boulevard': [582, 800] };
  for (const [edge, stations] of Object.entries(sites)) {
    const chunks = [createStormlineChunk(edge,0,1200,sampleStormlineRoad,'high'), createStormlineChunk(edge,0,1200,sampleStormlineRoad,'low')];
    const [high, low] = chunks, batch = c => c.group.getObjectByName('stormline:buildings:' + edge);
    try {
      const edit = batch(high), first = edit.userData.entryDrainFirstInstance;
      assert.deepEqual(edit.userData.entryDrainStations, stations);
      assert.equal(edit.count - first, stations.length * 5, 'five opaque pieces per outlet, no mast or lens');
      assert.equal(edit.userData.entryStreetsideFirstInstance + edit.userData.entryStreetsideStations.length * 9, first);
      assert.equal(batch(low).userData.entryDrainStations, undefined);
      const matrix = new Matrix4(), corner = new Vector3();
      for (let i = 0; i < stations.length * 5; i++) {
        const pose = sampleStormlineRoad(edge, stations[Math.floor(i / 5)]);
        const p = new Vector3(...pose.point), right = new Vector3(...pose.right);
        edit.getMatrixAt(first + i, matrix);
        for (const x of [-.5,.5]) for (const y of [-.5,.5]) for (const z of [-.5,.5]) {
          corner.set(x,y,z).applyMatrix4(matrix);
          assert.ok(corner.y < .3, 'outlets stay flush with the kerb');
          assert.ok(Math.abs(corner.sub(p).dot(right)) > 14, 'no outlet corner reaches the road half-width');
        }
      }
      high.setSubstationLow(true);
      assert.ok(edit.count <= edit.userData.entryStreetsideFirstInstance, 'low tier drops outlets with the other details');
    } finally { chunks.forEach(c=>c.dispose()); }
  }
});

test('every entry block has a signal and a drain outlet, on one side or the other, outside the road', () => {
  for (const [edge, length] of [['night-start', 1133], ['s-boulevard', 863]]) {
    const high = createStormlineChunk(edge,0,length,sampleStormlineRoad,'high'), low = createStormlineChunk(edge,0,length,sampleStormlineRoad,'low');
    const batch = c => c.group.getObjectByName('stormline:buildings:' + edge);
    try {
      const mesh = batch(high), { entryBlockFirstInstance: first, entryBlockParts: parts, entryStreetsideStations: pods,
        entryDrainStations: drains, entryStreetsideFirstInstance: end } = mesh.userData;
      assert.equal(first + parts.length, end);
      const near = (rows, s, reach) => rows.some(at => Math.abs(at - s) <= reach);
      const signals = [...pods, ...parts.filter(p => p.piece === 'lens').map(p => p.station)];
      const outlets = [...pods, ...drains, ...parts.filter(p => p.piece === 'mouth').map(p => p.station)];
      for (let s = 60; s < length - 60; s += 10) {
        assert.ok(near(signals, s, 100), `${edge} ${s}: no signal within 100 m`);
        assert.ok(near(outlets, s, 70), `${edge} ${s}: no outlet within 70 m`);
      }
      const matrix = new Matrix4(), corner = new Vector3();
      for (const [i, { station, piece }] of parts.entries()) {
        const { point, right } = sampleStormlineRoad(edge, station);
        mesh.getMatrixAt(first + i, matrix);
        for (const x of [-.5,.5]) for (const y of [-.5,.5]) for (const z of [-.5,.5]) {
          corner.set(x,y,z).applyMatrix4(matrix).sub(new Vector3(...point));
          assert.ok(Math.abs(corner.dot(new Vector3(...right))) > 14, `${edge} ${station}: ${piece} reaches the road or its rail`);
          assert.ok(corner.y < 4.6);
        }
      }
      assert.equal(batch(low).userData.entryBlockParts, undefined);
      high.setSubstationLow(true);
      assert.ok(mesh.count <= first, 'low tier drops them with the other details');
    } finally { high.dispose(); low.dispose(); }
  }
});

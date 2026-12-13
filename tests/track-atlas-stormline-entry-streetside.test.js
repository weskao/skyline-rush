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

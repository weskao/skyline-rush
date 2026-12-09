import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';

const sample = (_edge, s) => ({ point: [0, 24, -s], right: [1, 0, 0], up: [0, 1, 0] });
function dashIntervals(chunk, edge) {
  const object = chunk.group.getObjectByName(`stormline:lane-guides:${edge}`);
  if (!object) return [];
  assert.ok(object instanceof THREE.Mesh);
  const attribute = object.geometry.getAttribute('position');
  assert.equal(attribute.count % 4, 0);
  const ranges = [];
  for (let i = 0; i < attribute.count; i += 4) {
    ranges.push([-attribute.getZ(i), -attribute.getZ(i + 2)]);
    assert.ok(attribute.getY(i) > 24, 'Guides should sit slightly above wet asphalt');
  }
  return ranges;
}

test('wet highway has subdued, visible road guides even on low quality', () => {
  const low = createStormlineChunk('night-start', 0, 120, sample, 'low');
  const high = createStormlineChunk('night-start', 0, 120, sample, 'high');
  const flight = createStormlineChunk('roof-flight', 0, 120, sample, 'high');
  try {
    assert.ok(dashIntervals(low, 'night-start').length >= 4);
    assert.ok(dashIntervals(high, 'night-start').length >= 4);
    assert.deepEqual(dashIntervals(flight, 'roof-flight'), [], 'Flight gap must not gain a painted road');
  } finally { low.dispose(); high.dispose(); flight.dispose(); }
});

test('visible guide dashes do not disappear when streaming splits inside a dash', () => {
  const whole = createStormlineChunk('night-start', 0, 120, sample, 'medium');
  const first = createStormlineChunk('night-start', 0, 37, sample, 'medium');
  const second = createStormlineChunk('night-start', 37, 120, sample, 'medium');
  try {
    const a = dashIntervals(whole, 'night-start');
    const b = [...dashIntervals(first, 'night-start'), ...dashIntervals(second, 'night-start')];
    const covered = (ranges, position) => ranges.some(([from, to]) => position >= from && position <= to);
    for (let position = 0; position < 120; position += 0.5) {
      assert.equal(covered(b, position), covered(a, position), `Guide coverage changed at ${position} m`);
    }
  } finally { whole.dispose(); first.dispose(); second.dispose(); }
});

test('storm rail and edge glow each draw both sides once without a connector across the racing lane',()=>{
  const chunk=createStormlineChunk('night-start',8,123,sample,'medium');
  try {
    const lights=chunk.group.children.filter(o=>o.isLine);
    assert.equal(lights.length,2);
    assert.equal(lights.filter(o=>o.material.transparent).length,1);
    for(const batched of lights) {
      assert.ok(batched.isLineSegments);
      const vertices=batched.geometry.getAttribute('position'),index=batched.geometry.index;
      assert.ok(index && index.count%4===0);
      const chords=[];
      for(let i=0;i<index.count;i+=2){
        const a=index.getX(i),b=index.getX(i+1);
        assert.equal(vertices.getX(a),vertices.getX(b),'there is no beam across the lane');
        const z0=vertices.getZ(a),z1=vertices.getZ(b);
        assert.ok(Math.abs(z1-z0)>0 && Math.abs(z1-z0)<=8.0001);
        chords.push(Math.abs(z1-z0));
      }
      assert.ok(Math.abs(chords.reduce((x,y)=>x+y,0)-230)<1e-4,
        'both illuminated strips travel exactly the same length across the chunk');
    }
  }finally{chunk.dispose();}
});

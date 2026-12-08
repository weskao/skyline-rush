import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeAuroraIce, updateAuroraIce } from '../src/aurora-lakeshore-ice.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('Aurora lake pattern stays world-anchored through road rebasing and outside the driving lane', () => {
  const state = makeAuroraIce();
  const route = classicRoadRoute('aurora');
  const originAt = d => {const [x,z] = route.point(d);return {x,z};};
  const uniforms = state.auroraIceEdge.value;
  assert.equal(uniforms.length, 9);
  for (let i = 1; i < uniforms.length; i++) assert.ok(uniforms[i].y < uniforms[i-1].y);
  const shoreAt = z => {
    for (let i = 0; i+1 < uniforms.length; i++) {
      const [m,n] = uniforms.slice(i,i+2);
      if (z >= n.y && z <= m.y) return THREE.MathUtils.lerp(m.x,n.x,(z-m.y)/(n.y-m.y));
    }
  };
  for (let s = 30; s < 1950; s += 5) {
    const [x,z] = route.point(s, 11);
    assert.ok(shoreAt(z) - x >= 1.5, `Ice shading should never spill onto the road at ${s}`);
  }
  const at = state.auroraIceOrigin.value;
  updateAuroraIce(state, 'aurora', originAt(150), 150, false);
  assert.equal(state.auroraIceActive.value, 1);
  assert.deepEqual(at.toArray(), route.point(150));
  updateAuroraIce(state, 'aurora', originAt(1240), 1240, false);
  assert.equal(state.auroraIceEdge.value, uniforms);
  assert.equal(state.auroraIceOrigin.value, at);
  assert.deepEqual(at.toArray(), route.point(1240));
  for (const [id,d,endless] of [['aurora', 2700, false], ['aurora', 100, true], ['canyon',100,false]]) {
    updateAuroraIce(state,id,originAt(d),d,endless);
    assert.equal(state.auroraIceActive.value,0);
  }
});

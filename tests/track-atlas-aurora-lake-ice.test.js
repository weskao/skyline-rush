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

test('Aurora Low keeps the lake boundary but skips fine ice plates; raising quality reuses the same uniforms',()=>{
  const state=makeAuroraIce();
  const route=classicRoadRoute('aurora');
  const [x,z]=route.point(1100), origin={x,z};
  const outline=state.auroraIceEdge.value;
  const detail=state.auroraIceDetail;
  assert.ok(detail);
  updateAuroraIce(state,'aurora',origin,1100,false,'low');
  assert.equal(state.auroraIceActive.value,1);
  assert.equal(detail.value,0);
  updateAuroraIce(state,'aurora',origin,1100,false,'high');
  assert.equal(detail.value,1);
  assert.equal(state.auroraIceDetail,detail);
  assert.equal(state.auroraIceEdge.value,outline);
  updateAuroraIce(state,'aurora',origin,1100,true,'high');
  assert.equal(state.auroraIceActive.value,0);
  assert.equal(detail.value,0);
});

test('the finite descent fades the distant snow plane without retinting the early lake or Low',()=>{
  const state=makeAuroraIce(), route=classicRoadRoute('aurora');
  const update=(distance,quality='high',endless=false,id='aurora')=>{
    const [x,z]=route.point(Number.isFinite(distance)?distance:0);
    updateAuroraIce(state,id,{x,z},distance,endless,quality);
    return state.auroraTailSnow?.value;
  };
  assert.equal(update(1120),0,'the frozen lake retains its original authored color');
  assert.equal(state.auroraIceActive.value,1);
  assert.equal(update(5900),0);
  const halfway=update(6100);
  assert.ok(halfway>0&&halfway<1,'the snowline tone fades in without any sector pop');
  assert.equal(update(6500),1);
  assert.equal(state.auroraIceActive.value,0,'the late mountain haze does not extend the lake');
  assert.equal(update(7760,'medium'),1);
  assert.equal(update(7760,'low'),0);
  assert.equal(update(7760,'high',true),0);
  assert.equal(update(7760,'high',false,'canyon'),0);
  assert.equal(update(NaN),0);
});

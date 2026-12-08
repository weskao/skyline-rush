import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene } from 'three';
import { countAvatarCoverage, withoutRaceTraffic } from './fixtures/atlas-avatar-coverage.mjs';

test('full-car probe compares an isolated silhouette to depth-tested two-color passes', () => {
  const pixels = (...rgba) => Uint8Array.from(rgba.flatMap(rgb => [...rgb, 255]));
  const isolated = pixels([0,0,0], [200,200,200], [230,230,230], [255,255,255], [30,30,30]);
  const a = pixels([0,0,0], [20,200,20], [58,45,17], [140,70,40], [200,53,2]);
  const b = pixels([255,240,255], [220,20,220], [58,45,17], [130,80,40], [2,4,200]);
  assert.deepEqual(countAvatarCoverage(isolated, a, b), { expected:3, visible:1, missing:2 });
  assert.deepEqual(countAvatarCoverage(isolated, a, a), { expected:3, visible:0, missing:3 });
  assert.throws(() => countAvatarCoverage(isolated, a.subarray(0, 4), b), RangeError);
});

test('optional scenery-only probe hides road traffic only while capturing the mask', () => {
  const scene=new Scene(), traffic=new Group(), scenery=new Group();
  traffic.name='Traffic';scenery.name='Dune terrain';
  scene.add(traffic,scenery);
  const measure=()=>[traffic.visible,scenery.visible];
  assert.deepEqual(withoutRaceTraffic(scene,measure),[false,true]);
  assert.equal(traffic.visible,true);
  const error=new Error('readback failed');
  assert.throws(()=>withoutRaceTraffic(scene,()=>{throw error}),error);
  assert.equal(traffic.visible,true);
  traffic.visible=false;
  withoutRaceTraffic(scene,measure);
  assert.equal(traffic.visible,false);
});

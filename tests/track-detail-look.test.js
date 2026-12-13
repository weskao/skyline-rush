import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, HemisphereLight } from 'three';
import { raceTrack } from '../src/race-tracks.ts';
import { TRACK_DETAIL_STATIONS, createTrackDetailLook } from '../src/track-detail-look.ts';

const expected = [
  'canyon', 'aurora', 'taipei', 'alpine', 'coastal', 'cosmic', 'dune-tempest', 'monsoon-ruins',
  'skyfall-archipelago', 'volcanic-crown', 'stormline-megacity', 'frostbite-canyon',
];

test('reference lighting has four real in-course stations for all twelve target tracks only', () => {
  assert.deepEqual(Object.keys(TRACK_DETAIL_STATIONS), expected);
  for (const id of expected) {
    const rows = TRACK_DETAIL_STATIONS[id];
    assert.equal(rows.length, 4);
    assert.ok(rows.every(([, color]) => /^#[0-9a-f]{6}$/i.test(color)));
    assert.equal(rows[0][0], 0);
    for (let i = 1; i < rows.length; i++) {
      assert.ok(rows[i][0] > rows[i - 1][0]);
      assert.ok(rows[i][0] < raceTrack(id).length);
    }
  }
});

test('sector art bounces into the existing hemisphere light without light objects or discontinuities', () => {
  const light = new HemisphereLight('#90bcff');
  const original = light.color.clone(), apply = createTrackDetailLook(light);
  apply('taipei', 1700 - .01, true);
  const before = light.color.clone();
  apply('taipei', 1700 + .01, true);
  assert.ok(Math.abs(light.color.r - before.r) < .001, 'transition remains continuous');
  apply('taipei', 6000, true);
  assert.notDeepEqual(light.color.toArray(), before.toArray());
  assert.equal(light.children.length, 0);
  assert.equal(light.intensity, 1);
  for (const id of ['tokyo', 'coast', 'neon', 'spiral', 'toString', 'fresh']) {
    apply(id, 0, true);
    assert.ok(light.color.equals(original), `excluded ${id} keeps its light`);
  }
  apply('cosmic', 8000, true);
  apply('cosmic', 8000, false);
  assert.ok(light.color.equals(original), 'explicit weather, other modes and fallback restore the ungraded light');
  apply('cosmic', Infinity, true);
  assert.deepEqual(light.color.toArray(), new Color('#90bcff').toArray());
});

test('new World Tour landmark detail stays in its authored footprint and draw budget', async () => {
  const { Box3 } = await import('three');
  const { makeLandmark } = await import('../src/world-tour-landmarks.js');
  const { mergeStaticMeshes } = await import('../src/world-tour-batching.ts');
  for (const [kind, limit, expectedFaces, bounds, minimum] of [
    ['office', 5, 'parapet', [64.5, 75.6, 14]],
    ['gate', 6, 'masonry', [24.53, 48.81, 13.24]],
    ['temple', 5, 'eaves', [25.5, 41.5, 17.47]],
    ['tunnel', 3, 'portal', [32, 35.71, 16.64]],
    // The cape lighthouse's keeper wing intentionally extends to +X. Its actual road setback
    // and unchanged five draws are independently checked by track-atlas-coastal-lighthouse.
    ['lighthouse', 5, 'balcony', [43.501, 72, 15.74], [-12.501, -12.81]],
    ['cosmic-gate', 4, 'rib', [30.78, 53.78, 9]],
  ]) {
    const landmark = makeLandmark(kind);
    assert.ok(landmark.children.some(x => x.name === `atlas-${expectedFaces}`), kind);
    if (kind === 'office') {
      const roof = new Box3();
      for (const part of landmark.children) {
        if (!part.name.startsWith('taipei-office-flag')) roof.expandByObject(part);
      }
      assert.ok(roof.max.y <= 68.501, 'only the authored rooftop flag extends above the office envelope');
    }
    mergeStaticMeshes(landmark);
    const box = new Box3().setFromObject(landmark);
    assert.ok(box.max.toArray().every((v, i) => v <= bounds[i] + .001), kind);
    const [minX,minZ]=minimum??[-bounds[0],-bounds[2]-.001];
    assert.ok(box.min.x >= minX && box.min.z >= minZ, kind);
    assert.ok(landmark.children.filter(x => x.isMesh).length <= limit, kind);
    for (const mesh of landmark.children) {
      if (mesh.userData.ownGeometry) mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
});

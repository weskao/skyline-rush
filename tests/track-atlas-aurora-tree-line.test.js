import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Scene, Vector3 } from 'three';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { AURORA_FIR_COMPANIONS, auroraFirCompanions, auroraForestBand } from '../src/aurora-forest-bands.ts';

const route = classicRoadRoute('aurora');
const first = 1980, last = 3000;
const standing = quality => [
  ...auroraFirCompanions(first, last, quality),
  ...Array.from({ length: 16 }, (_, i) => 2040 + i * 60).map(station => ({ station, ...auroraForestBand(station) })),
];

test('the fast S-bends have a tree line several firs deep instead of single firs', () => {
  const deep = tree => Math.abs(tree.lane) >= 36;
  for (const [quality, total, behind] of [['high', 64, 40], ['medium', 38, 20]]) {
    const firs = standing(quality);
    assert.ok(firs.length >= total, `${quality}: ${firs.length} firs between 1.980 and 3.000 km`);
    assert.ok(firs.filter(deep).length >= behind, `${quality}: a second row stands behind the shoulder firs`);
    // Look 240 m ahead anywhere in the bends: both banks hold a group, not one tree.
    for (let from = 2040; from <= 2760; from += 60) for (const side of [-1, 1]) {
      const near = firs.filter(({ station, lane }) => Math.sign(lane) === side && station >= from && station < from + 240);
      assert.ok(near.length >= (quality === 'high' ? 5 : 3), `${quality}: ${near.length} firs on side ${side} from ${from} m`);
    }
  }
  assert.equal(auroraFirCompanions(first, last, 'low').length, 0, 'Low keeps its own forest');
});

test('every S-bend fir is rooted in the drawn shelf and leaves the road and signs clear', () => {
  const scene = new Scene(), terrain = createAuroraEscarpment(scene), ray = new Raycaster(), down = new Vector3(0, -1, 0);
  const firs = AURORA_FIR_COMPANIONS.filter(({ station }) => station >= first && station < last);
  try {
    for (const { station, lane, seat, trunkWidth, radius } of firs) {
      terrain.update(route, station, 'high');
      scene.updateMatrixWorld(true);
      const rock = scene.getObjectByName('Aurora snow-layered escarpment');
      const [x, z] = route.point(station, lane), [ox, oz] = route.point(station);
      const root = seat - 1.1;
      for (let i = 0; i < 17; i++) {
        const reach = i === 16 ? 0 : .23 * trunkWidth, angle = i * Math.PI / 8;
        ray.set(new Vector3(x - ox + reach * Math.cos(angle), 90, z - oz + reach * Math.sin(angle)), down);
        const hit = ray.intersectObject(rock, false)[0];
        assert.ok(hit && hit.point.y > root, `the trunk at ${station} m has rock all around its foot: ${hit ? (hit.point.y - root).toFixed(3) : "no rock"}`);
      }
      assert.ok(Math.abs(lane) - radius >= 23, `the crown at ${station} m stays behind the arrow signs`);
    }
  } finally { terrain.dispose(); }
});

test('the deeper tree line stays in the four existing draws', () => {
  const kit = createClassicTrackScenery(new Scene()), layers = kit.groups.aurora.children;
  try {
    kit.update('aurora', route, 2100, 'high', true);
    assert.equal(layers.length, 4);
    const count = 24 + auroraFirCompanions(1980, 3360, 'high').length;
    assert.deepEqual(layers.map(layer => layer.count), [count, count, count, 24]);
    assert.ok(layers[0].instanceMatrix.count >= count, 'the matrix buffer holds the densest window');
    kit.update('aurora', route, 2100, 'high', false);
    assert.deepEqual(layers.map(layer => layer.count), [24, 24, 24, 24], 'Endless keeps its forest');
  } finally { kit.dispose(); }
});

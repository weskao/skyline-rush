import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { detailPlan, landmarkSafePlan } from '../src/world-tour-scene.js';
import { createSceneryKit, isSolidProp, propParts } from '../src/world-tour-scenery.js';
import { createTunnelKit } from '../src/world-tour-tunnels.js';

// The drawn stone, measured from the real pieces instead of from the filter's own numbers.
const kit = createSceneryKit(), tunnels = createTunnelKit(kit);
const place = kit.place;
const walls = [];
kit.place = (piece, _id, distance) => {
  for (const mesh of piece.children) {
    const box = new Box3().setFromObject(mesh);
    if (box.min.y < 1 && box.max.y > 10) walls.push({ inner: Math.min(Math.abs(box.min.x), Math.abs(box.max.x)),
      outer: Math.max(Math.abs(box.min.x), Math.abs(box.max.x)), side: Math.sign(box.min.x), from: distance - box.max.z, to: distance - box.min.z });
  }
  return piece;
};
for (let chunk = 0; chunk <= 83; chunk++) tunnels.buildChunk('taipei', chunk, RACE_TRACKS.taipei.sections);
kit.place = place;
const cutsWall = item => propParts(item.kind).some(b => {
  const x = [b.min.x, b.max.x].map(v => item.side * (item.side * item.offset + v * item.size)).sort((a, c) => a - c);
  const from = item.distance - b.max.z * item.size, to = item.distance - b.min.z * item.size;
  return walls.some(w => w.side === item.side && x[0] < w.outer - .05 && x[1] > w.inner + .05 && from < w.to && to > w.from);
});
const plan = (quality, finite = true) => Array.from({ length: 84 }, (_, c) => detailPlan('taipei', c, quality, true, finite)).flat();
const key = item => [item.slot, item.kind, item.side, item.distance].join();

test('no street tree, shelter or shop front grows through the sunken road walls', () => {
  assert.ok(walls.length > 80, 'measured the real wall pieces');
  for (const quality of ['high', 'medium', 'low'])
    assert.deepEqual(plan(quality).filter(i => !isSolidProp(i) && cutsWall(i)).map(i => `${i.kind} ${i.distance.toFixed(0)}`), [], quality);
});

test('obstacles, every prop clear of the stone and Endless stay as they were', () => {
  const street = Array.from({ length: 84 }, (_, c) => landmarkSafePlan('taipei', c, false, true)).flat();
  const kept = new Set(plan('high').map(i => [i.slot, i.side, i.distance].join()));
  const lost = street.filter(i => !kept.has([i.slot, i.side, i.distance].join()));
  assert.ok(lost.length > 0 && lost.every(i => !isSolidProp(i) && cutsWall(i)), lost.map(key).join(' '));
  assert.deepEqual(plan('high', false).map(key), street.map(key));
});

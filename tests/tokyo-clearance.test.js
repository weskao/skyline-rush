import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Vector3 } from 'three';
import { loadTokyoKit, measureTokyoFootprints } from '../scripts/assets/tokyo-footprints.mjs';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { createClashIndex, clashDepth, footprintBoxes, placedSlabs, TOKYO_CLASH_TOLERANCE } from '../src/tokyo-clash.ts';
import { tokyoDetailBlocker, tokyoKitBlocks, tokyoLayout, tokyoRunOn } from '../src/tokyo-clearance.ts';
import { TOKYO_FOOTPRINTS } from '../src/tokyo-footprints.ts';
import { createTokyoPlacer } from '../src/tokyo-placement.ts';
import { TOKYO_WORKSITE, tokyoWorksiteGround } from '../src/tokyo-worksite.ts';
import { trackFrame } from '../src/track-paths.ts';
import { WORLD_THEMES, blocksLandmark, detailPlan } from '../src/world-tour-scene.js';
import { SCENERY_CHUNK_METRES, blocksTokyoBranch, detailSetPlan, isSolidProp, tokyoPropSlabs, tokyoRunOnShifts, tokyoSpanSlabs } from '../src/world-tour-scenery.js';

const CHUNKS = Math.floor(RACE_TRACKS.tokyo.length / SCENERY_CHUNK_METRES) + 1;
const UNPLACED = new Set(['tower', 'tower_far', 'commuter_car']);
const landmarks = item => WORLD_THEMES.tokyo.landmarks.some(l => blocksLandmark('tokyo', l, item));
const layoutAt = tier => tokyoLayout().filter(item => !UNPLACED.has(item.piece) && (tier === 'high' || !item.highOnly));
const label = item => item.piece ? `${item.piece}@${item.at.toFixed(0)}/${item.lateral.toFixed(1)}${item.branch ?? ''}`
  : `${item.kind}@${item.distance.toFixed(0)}/${(item.side * item.offset).toFixed(1)}`;
// The rail deck and its High-only detail are one structure drawn at the same station.
const composite = (a, b) => a.piece?.startsWith('rail_span') && b.piece?.startsWith('rail_span') && a.at === b.at;

/** Pieces in order, each checked against the earlier ones (and an optional fixed set): the clashing pairs. */
function clashes(groups, glb = true) {
  const index = createClashIndex(), found = [], of = item => slabsOf(item, glb);
  for (const [items, check] of groups) {
    for (const item of items) {
      const slabs = of(item), other = check && index.clash(slabs, owner => composite(owner, item));
      if (other) found.push(`${label(item)} <> ${label(other)} ${clashDepth(slabs, of(other)).toFixed(2)}`);
      index.add(slabs, item);
    }
  }
  return found;
}
// As drawn: a solid rail line on the GLB tiers runs on over the spans tokyoRunOn keeps; the fallback draws no run-on
// (its bridge over the road lands on an abutment at the far kerb, tokyo-rail-line.js).
const slabsOf = (item, glb = true) => item.piece ? placedSlabs(item, footprintBoxes(item.piece))
  : tokyoRunOnShifts(item).away.length ? [0, ...glb ? tokyoRunOn(item) : []].flatMap(dx => tokyoSpanSlabs(item, dx)) : tokyoPropSlabs(item);

// The streamed props a chunk draws, filtered as world-tour-scene.js streams them.
function streamed(level, glb) {
  const items = [];
  for (let chunk = 0; chunk < CHUNKS; chunk++) {
    for (const item of [...detailPlan('tokyo', chunk, level, true),
      ...detailSetPlan('tokyo', chunk, level, tokyoDetailBlocker(landmarks), true)]) {
      const solid = isSolidProp(item);
      if (glb && !solid && (['train', 'rail-viaduct', 'night-shop', 'sign-stack'].includes(item.kind) || tokyoKitBlocks(item, level === 'high'))) continue;
      if (!solid && blocksTokyoBranch(item)) continue;
      items.push(item);
    }
  }
  return items;
}

test('the Tokyo footprint table matches the shipped GLB', async () => {
  assert.deepEqual(measureTokyoFootprints(await loadTokyoKit()), TOKYO_FOOTPRINTS);
});

for (const tier of ['high', 'medium']) {
  test(`no two Tokyo kit pieces cut into each other on ${tier}`, () => {
    const found = clashes([[layoutAt(tier), true]]);
    assert.deepEqual(found, [], `${found.length} overlaps`);
  });
}

test('the reported crossing and return-boulevard office pairs stand apart', () => {
  const near = (piece, at, lateral) => tokyoLayout().filter(item => item.piece === piece &&
    Math.abs(item.at - at) <= 20 && Math.abs(item.lateral - lateral) < 1);
  for (const [a, b] of [[['office_mid', 10594, 63], ['office_mid', 10588, 38]],
    [['office_tall', 10246, 63], ['office_mid', 10216, 38]], [['retail_corner', 676, 37], ['office_mid', 682, 57]]]) {
    for (const p of near(...a)) for (const q of near(...b)) {
      assert.ok(clashDepth(slabsOf(p), slabsOf(q)) <= TOKYO_CLASH_TOLERANCE, `${label(p)} <> ${label(q)}`);
    }
  }
});

for (const [level, glb] of [['low', false], ['medium', false], ['high', false], ['medium', true], ['high', true]]) {
  test(`streamed Tokyo props stay clear of each other${glb ? ' and of the kit layout' : ''} on ${level} (${glb ? 'GLB' : 'fallback'})`, () => {
    const props = streamed(level, glb);
    const found = clashes([...glb ? [[layoutAt(level), false]] : [], [props, true]], glb);
    assert.deepEqual(found, [], `${found.length} overlaps`);
  });
}

test('pieces on the S/U worksite grade stand on it at every footprint corner', () => {
  const place = createTokyoPlacer(), dummy = new Object3D(), corner = new Vector3(), offset = new Vector3();
  const floating = [];
  for (const item of tokyoLayout()) {
    if (item.branch || item.lateral <= 21.9 || item.at < TOKYO_WORKSITE.from || item.at > TOKYO_WORKSITE.to) continue;
    const { point, right, forward } = trackFrame('tokyo', item.at, true);
    place(dummy, { ...item, height: 0 });
    const [x0, z0, x1, z1] = TOKYO_FOOTPRINTS[item.piece][0];
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) {
      corner.set(x, 0, z).applyMatrix4(dummy.matrix);
      offset.set(corner.x - point.x, 0, corner.z - point.z);
      const lateral = offset.x * right[0] + offset.z * right[2], along = offset.x * forward[0] + offset.z * forward[2];
      const gap = (item.height ?? 0) - tokyoWorksiteGround(item.at + along, lateral);
      if (gap > .05) floating.push(`${label(item)} ${gap.toFixed(2)} m`);
    }
  }
  assert.deepEqual(floating, []);
});

test('one detail blocker shared by every chunk places the same details as a fresh one per chunk', () => {
  const shared = tokyoDetailBlocker(landmarks); // more chunks than the blocker keeps, so eviction is covered
  for (let chunk = 0; chunk < CHUNKS; chunk++) {
    assert.deepEqual(detailSetPlan('tokyo', chunk, 'high', shared, true),
      detailSetPlan('tokyo', chunk, 'high', tokyoDetailBlocker(landmarks), true), `chunk ${chunk}`);
  }
});

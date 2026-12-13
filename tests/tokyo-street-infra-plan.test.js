import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROAD_LIMIT } from '../src/game.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { createClashIndex, footprintBoxes, placedSlabs } from '../src/tokyo-clash.ts';
import { tokyoDetailBlocker, tokyoKitBlocks, tokyoLayout, tokyoRunOn } from '../src/tokyo-clearance.ts';
import { TOKYO_CROSSING, TOKYO_SIDE_STREETS } from '../src/tokyo-layout.ts';
import { tokyoRailBridges } from '../src/tokyo-rail-bridge.ts';
import { blocksTokyoShortcut } from '../src/tokyo-shortcuts.ts';
import { profileRoad } from '../src/track-profile-road.ts';
import {
  TOKYO_INFRA_BOXES, TOKYO_INFRA_PIECES, TOKYO_SIGNAL_CYCLE, tokyoInfraCables, tokyoInfraSlabs, tokyoSignalPhase, tokyoStreetInfraPlan,
} from '../src/tokyo-street-infra-plan.ts';
import { planTokyoStreetInfra } from '../src/tokyo-street-infra-planner.ts';
import { WORLD_THEMES, blocksLandmark, detailPlan } from '../src/world-tour-scene.js';
import {
  SCENERY_CHUNK_METRES, blocksTokyoBranch, detailSetPlan, isSolidProp, tokyoPropSlabs, tokyoRunOnShifts, tokyoSpanSlabs,
} from '../src/world-tour-scenery.js';

const plan = tokyoStreetInfraPlan();
const FLAT = new Set(['tactile_pad', 'kerb_return_ahead', 'kerb_return_behind']);
const REACH = ROAD_LIMIT + .85; // a car body's outer edge at the road limit
const label = item => `${item.piece}@${item.at.toFixed(1)}/${item.lateral.toFixed(2)}`;
// Plan corners of each local box: lateral and station, as groundTokyoItem rotates them (local z points back).
const corners = item => TOKYO_INFRA_BOXES[item.piece].flatMap(([x0, y0, z0, x1, y1, z1]) =>
  [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => {
    const cos = Math.cos(item.yaw ?? 0), sin = Math.sin(item.yaw ?? 0);
    return { lateral: item.lateral + cos * x + sin * z, at: item.at + sin * x - cos * z, y0, y1 };
  }));

test('the plan places every street-infrastructure piece, deterministically', () => {
  // The shipped table is the planner's output: regenerate with `node assets-src/tokyo-street-infra/plan.mjs`.
  assert.deepEqual(plan, planTokyoStreetInfra(), 'the table matches the planner (layout or streamed props changed?)');
  const poles = new Set(plan.filter(item => item.piece === 'utility_pole').map(item => `${item.at}/${item.lateral}`));
  for (const box of plan.filter(item => item.piece === 'utility_box')) {
    assert.ok(poles.has(`${box.at - 3}/${Math.sign(box.lateral) * 16.9}`), `${label(box)} stands by its pole`);
  }
  const counts = Object.fromEntries(TOKYO_INFRA_PIECES.map(piece => [piece, plan.filter(item => item.piece === piece).length]));
  for (const piece of TOKYO_INFRA_PIECES) assert.ok(counts[piece] > 0, `${piece} is placed`);
  assert.ok(counts.utility_pole >= 40, `utility poles ${counts.utility_pole}`);
  assert.ok(counts.signal_mast >= 2 && counts.ped_signal >= 2, 'the crossing is signalled');
  assert.ok(counts.bus_shelter >= 2 && counts.bus_stop_sign === counts.bus_shelter, 'each shelter has its stop sign');
  for (const item of plan) assert.ok(Number.isFinite(item.at) && Number.isFinite(item.lateral), label(item));
});

test('nothing stands on the drivable road: every part is outside the car reach, every grounded part on the kerb or pavement', () => {
  for (const item of plan) {
    for (const corner of corners(item)) {
      assert.ok(Math.abs(corner.lateral) >= REACH, `${label(item)} reaches ${corner.lateral.toFixed(2)}`);
      if (corner.y0 < 2) {
        const drain = item.piece === 'corner_drain_guard' && corner.y0 === 0;
        const kerb = drain ? 15.7 : item.piece.startsWith('kerb_return') ? 16.07 : 16.13;
        assert.ok(Math.abs(corner.lateral) >= kerb && Math.abs(corner.lateral) <= (drain ? 16.08 : 21.95),
          `${label(item)} grounded at ${corner.lateral.toFixed(2)}`);
      }
    }
    // This kit's gutter pivot is shared by the curb returns and the combined rail and drain piece.
    const inGutter = item.piece.startsWith('kerb_return') || item.piece === 'corner_drain_guard';
    assert.equal(item.height, inGutter ? -.15 : -.025, label(item));
  }
});

test('the signal mast arm ends outside the car reach and its heads face the drivers they serve', () => {
  const masts = plan.filter(item => item.piece === 'signal_mast');
  for (const item of masts) {
    assert.ok(Math.abs(item.at - TOKYO_CROSSING) < 40, label(item));
    // Right kerb faces the player (+Z, yaw 0); left kerb faces oncoming traffic (yaw π).
    assert.equal(item.yaw ?? 0, item.lateral > 0 ? 0 : Math.PI, label(item));
  }
  assert.ok(masts.some(item => item.lateral > 0 && item.at > TOKYO_CROSSING), 'the player sees a mast past the crossing');
});

test('shortcuts, tunnels, side-street mouths and rail bridges stay clear', () => {
  const road = profileRoad('tokyo');
  const enclosed = RACE_TRACKS.tokyo.sections.filter(s => s.type === 'tunnel' || s.type === 'boost-tunnel');
  const bridges = tokyoRailBridges();
  for (const item of plan) {
    const [x, z] = road.point(item.at, item.lateral);
    const radius = Math.max(...TOKYO_INFRA_BOXES[item.piece].flatMap(b => [Math.abs(b[0]), Math.abs(b[3]), Math.abs(b[2]), Math.abs(b[5])]));
    assert.ok(!blocksTokyoShortcut(x, z, radius), `${label(item)} in a shortcut corridor`);
    for (const s of enclosed) assert.ok(item.at < s.from - 4 || item.at > s.to + 4, `${label(item)} in ${s.type} ${s.from}`);
    for (const link of TOKYO_SIDE_STREETS) {
      if (Math.sign(item.lateral) !== link.side || item.piece.startsWith('kerb_return')) continue;
      for (const corner of corners(item)) assert.ok(corner.at < link.from - .5 || corner.at > link.to + .5, `${label(item)} in the mouth at ${link.from}`);
    }
    for (const row of bridges) {
      const under = item.at > row.from - 2 && item.at < row.to + 2 && item.lateral > row.lo - 1 && item.lateral < row.hi + 1;
      assert.ok(!under, `${label(item)} under the rail bridge at ${row.at}`);
    }
  }
});

test('each side-street mouth gets a kerb return on both corners and a pair of curve mirrors across the road', () => {
  for (const link of TOKYO_SIDE_STREETS) {
    const returns = plan.filter(item => item.piece.startsWith('kerb_return') && Math.sign(item.lateral) === link.side);
    for (const edge of [link.from, link.to]) {
      const corner = returns.find(item => Math.abs(item.at - edge) < .01);
      assert.ok(corner, `kerb return at ${edge}`);
      assert.equal(Math.abs(corner.lateral), 16.08);
      // The strip lies inside the mouth, on the alley side of the pavement's end.
      for (const point of corners(corner)) assert.ok(point.at >= link.from - .01 && point.at <= link.to + .01, `${label(corner)} at ${point.at}`);
    }
    const mirrors = plan.filter(item => item.piece === 'curve_mirror' && Math.sign(item.lateral) === -link.side
      && item.at > link.from - 6 && item.at < link.to + 6);
    assert.equal(mirrors.length, 2, `mirrors across the mouth at ${link.from}`);
    for (const mirror of mirrors) {
      // The glass (+Z) turns toward the road centre: its lateral component points at the mouth.
      const across = Math.sin(mirror.yaw) * Math.sign(mirror.lateral);
      assert.ok(across < -.5, `${label(mirror)} faces the mouth`);
    }
  }
});

// The streamed props a chunk draws on any tier, as tests/tokyo-clearance.test.js streams them.
const CHUNKS = Math.floor(RACE_TRACKS.tokyo.length / SCENERY_CHUNK_METRES) + 1;
const landmarks = item => WORLD_THEMES.tokyo.landmarks.some(l => blocksLandmark('tokyo', l, item));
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
const UNPLACED = new Set(['tower', 'tower_far', 'commuter_car']);
const propSlabs = (item, glb) => tokyoRunOnShifts(item).away.length ? [0, ...glb ? tokyoRunOn(item) : []].flatMap(dx => tokyoSpanSlabs(item, dx)) : tokyoPropSlabs(item);

for (const [level, glb] of [['low', false], ['medium', true], ['high', true], ['high', false]]) {
  test(`no infrastructure piece cuts into the kit, a streamed prop or another piece (${level}, ${glb ? 'GLB' : 'fallback'})`, () => {
    const index = createClashIndex(), found = [];
    if (glb) for (const item of tokyoLayout()) if (!UNPLACED.has(item.piece)) index.add(placedSlabs(item, footprintBoxes(item.piece)), item.piece);
    for (const item of streamed(level, glb)) index.add(propSlabs(item, glb), `${item.kind}@${item.distance.toFixed(0)}`);
    for (const item of plan) {
      if (FLAT.has(item.piece)) continue;
      const slabs = tokyoInfraSlabs(item), other = index.clash(slabs);
      if (other) found.push(`${label(item)} <> ${other}`);
      index.add(slabs, label(item));
    }
    assert.deepEqual(found, []);
  });
}

test('the plan boxes are the shipped GLB node bounds (bounds.json), never nominal sizes', () => {
  const { nodes } = JSON.parse(readFileSync(new URL('../assets-src/tokyo-street-infra/bounds.json', import.meta.url)));
  for (const piece of TOKYO_INFRA_PIECES) {
    const boxes = TOKYO_INFRA_BOXES[piece], { min, max } = nodes[piece];
    const union = [0, 1, 2].map(i => Math.min(...boxes.map(b => b[i]))).concat([0, 1, 2].map(i => Math.max(...boxes.map(b => b[i + 3]))));
    assert.deepEqual(union.map(v => +v.toFixed(3)), [...min, ...max].map(v => +v.toFixed(3)), piece);
  }
});

test('utility wires run pole to pole on one kerb, sagging between the crossarms', () => {
  const poles = plan.filter(item => item.piece === 'utility_pole');
  const runs = tokyoInfraCables(plan);
  assert.ok(runs.length >= poles.length / 2, `${runs.length} spans`);
  for (const span of runs) {
    assert.equal(span.length % 2, 0);
    const ends = [span[0], span.at(-1)], middle = span[Math.floor(span.length / 2)];
    assert.ok(ends.every(point => point.every(Number.isFinite)));
    assert.ok(middle[1] < Math.max(ends[0][1], ends[1][1]), 'the wire sags');
  }
});

test('a traffic signal shows only legal states, through the countdown and across GO', () => {
  const vehicle = new Set(['green', 'amber', 'red']), next = { green: 'amber', amber: 'red', red: 'green' };
  let previous = tokyoSignalPhase(-12), redSince = -Infinity, walkEnded = -Infinity;
  for (let step = -12 * 40 + 1; step <= 3 * TOKYO_SIGNAL_CYCLE * 40; step++) {
    const t = step / 40, phase = tokyoSignalPhase(t);
    assert.ok(vehicle.has(phase.vehicle), `t=${t}`);
    if (phase.vehicle !== previous.vehicle) {
      assert.equal(phase.vehicle, next[previous.vehicle], `t=${t}: ${previous.vehicle} → ${phase.vehicle}`);
      if (phase.vehicle === 'red') redSince = t;
      if (phase.vehicle === 'green') assert.ok(t - walkEnded >= 1, `t=${t}: green ${t - walkEnded}s after the walk ended`);
    }
    // Pedestrians walk (or see the flashing figure) only while traffic has red, after an all-red clearance.
    if (phase.walk !== 'stop') {
      assert.equal(phase.vehicle, 'red', `t=${t}`);
      assert.ok(t - redSince >= 2, `t=${t}: walk ${t - redSince}s after red`);
    }
    if (previous.walk !== 'stop' && phase.walk === 'stop') walkEnded = t;
    assert.ok(['walk', 'stop', 'dark'].includes(phase.walk), `t=${t}`);
    previous = phase;
  }
  // GO is no restart: the state just before 0 leads into the state at 0 like any other frame.
  assert.deepEqual(tokyoSignalPhase(TOKYO_SIGNAL_CYCLE * -2 + 5), tokyoSignalPhase(5));
});

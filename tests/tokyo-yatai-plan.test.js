// Where Tokyo's street vendors and local props stand: a pure plan, checked against the real layout and road.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { profileRoad } from '../src/track-profile-road.ts';
import { blocksTokyoShortcut } from '../src/tokyo-shortcuts.ts';
import { TOKYO_SIDE_STREETS } from '../src/tokyo-layout.ts';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { TOKYO_FOOTPRINTS } from '../src/tokyo-footprints.ts';
import { clashDepth, footprintBoxes, placedSlabs, TOKYO_CLASH_TOLERANCE } from '../src/tokyo-clash.ts';
import { TOKYO_SPECIES, TOKYO_STALLS, TOKYO_STALL_FAR } from '../src/tokyo-yatai-manifest.ts';
import { TOKYO_YATAI_BOXES, TOKYO_YATAI_SPANS, tokyoStreetLifePlan, tokyoYataiPlan } from '../src/tokyo-yatai-plan.ts';
import { tokyoShopPlan } from '../src/tokyo-shops-plan.ts';
import { trackFrame } from '../src/track-paths.ts';
import { tokyoStreetInfraPlan, tokyoInfraSlabs } from '../src/tokyo-street-infra-plan.ts';
import { tokyoVendorFallbackPlan } from '../src/tokyo-yatai-procedural.ts';
import { tokyoStreamedSlabs } from '../src/tokyo-yatai-streamed.ts';
import { TOKYO_STATION_DRESSING } from '../src/tokyo-rail-station.ts';
import { homeCorner, tokyoHomeGround, tokyoHomesPlan } from '../src/tokyo-homes.ts';

const plan = tokyoYataiPlan();
const side = item => Math.sign(item.lateral);
const slabsOf = item => placedSlabs(item, TOKYO_YATAI_BOXES[item.node]);
const stationDressing = item => TOKYO_STATION_DRESSING.some(row => row.at === item.at && row.lateral === item.lateral && row.species === item.node);
const residentialDressing = item => tokyoHomesPlan().fixtures.some(row => row.at === item.at && row.lateral === item.lateral && row.species === item.node);

test('the plan is deterministic and built once', () => {
  assert.equal(tokyoYataiPlan(), plan);
  assert.ok(plan.length > 120, `${plan.length} items`);
  assert.deepEqual(plan.map(item => item.at), [...plan.map(item => item.at)].sort((a, b) => a - b), 'sorted by distance');
});

test('every item is a known node with a finite pose and a scale above zero', () => {
  const known = new Set([...TOKYO_SPECIES, ...TOKYO_STALLS]);
  for (const item of plan) {
    assert.ok(known.has(item.node), item.node);
    assert.ok(Number.isFinite(item.at) && Number.isFinite(item.lateral) && Number.isFinite(item.yaw ?? 0), JSON.stringify(item));
    assert.ok(item.scale.every(n => n > 0), JSON.stringify(item));
  }
});

test('every species and both stalls are used, and a stall has a far node', () => {
  const used = new Set(tokyoStreetLifePlan(tokyoShopPlan(tokyoLayout())).map(item => item.node));
  for (const node of [...TOKYO_SPECIES, ...TOKYO_STALLS]) assert.ok(used.has(node), `${node} is never placed`);
  for (const item of plan.filter(item => TOKYO_STALLS.includes(item.node))) assert.equal(item.far, TOKYO_STALL_FAR[item.node]);
  assert.ok(plan.filter(item => TOKYO_STALLS.includes(item.node)).length >= 50);
});

test('only authored dressing enters reserved districts; nothing stands near either end', () => {
  const length = RACE_TRACKS.tokyo.length;
  for (const item of plan) {
    if (!item.alley && !stationDressing(item)) {
      for (const [from, to] of TOKYO_YATAI_SPANS) assert.ok(item.at < from || item.at > to, `${item.node} at ${item.at} inside ${from}-${to}`);
    }
    assert.ok(item.at > 120 && item.at < length - 150, `${item.node} at ${item.at} near an end`);
  }
  for (const { from, to } of TOKYO_SIDE_STREETS) assert.ok(plan.every(item => item.alley || Math.abs(item.at - (from + to) / 2) > 20));
});

test('a stall faces the road from the pavement, clear of the lane the car can reach', () => {
  for (const item of plan.filter(item => TOKYO_STALLS.includes(item.node) && !item.alley)) {
    assert.ok(Math.abs(Math.abs(item.yaw + side(item) * Math.PI / 2)) < 1e-9, `yaw ${item.yaw} on side ${side(item)}`);
    const front = Math.abs(item.lateral) - 1.3 * item.scale[2]; // the stall's own front reaches 1.24 m (measured on the GLB)
    assert.ok(front >= 13.2, `front edge at ${front} m of a 11.05 m car reach`);
    assert.ok(Math.abs(item.lateral) <= 17.2, `${item.lateral} m is off the pavement`);
  }
});

test('ramen serves the main street from the sidewalk beside the first alley', () => {
  const alley = plan.filter(item => item.alley);
  assert.deepEqual(alley.map(item => item.node), ['yatai_ramen', 'yatai_oden']);
  const [ramen] = alley;
  const { to, side: curb } = TOKYO_SIDE_STREETS[0];
  const [[x0, bottom, z0, x1, , z1]] = TOKYO_YATAI_BOXES.yatai_ramen;
  assert.equal(Math.sign(ramen.lateral), curb);
  assert.equal(ramen.yaw, -curb * Math.PI / 2);
  const apron = z1 + 1.25;
  for (const [x, z] of [[x0, z0], [x0, apron], [x1, z0], [x1, apron]]) {
    const [at, lateral] = homeCorner(ramen, x, z);
    assert.ok(at > to + 3 && at < to + 12, 'cart and customers stay next to the alley and off its roadway');
    assert.ok(Math.abs(lateral) >= 18.3 && Math.abs(lateral) <= 21.9, 'the customer space leaves the tactile strip open');
  }
  assert.ok(Math.abs(ramen.height + bottom - tokyoHomeGround(ramen.lateral)) < .001);
  const cartAndApron = [...slabsOf(ramen), ...placedSlabs(ramen, [[x0, bottom, z1, x1, 2.1, apron]])];
  const solids = [
    ...tokyoStreamedSlabs(RACE_TRACKS.tokyo.length), ...tokyoStreetInfraPlan().map(tokyoInfraSlabs),
    ...tokyoLayout().filter(item => Math.abs(item.at - ramen.at) < 40 && TOKYO_FOOTPRINTS[item.piece])
      .map(item => placedSlabs(item, footprintBoxes(item.piece))),
    ...plan.filter(item => item !== ramen && Math.abs(item.at - ramen.at) < 12).map(slabsOf),
  ];
  assert.ok(solids.every(other => clashDepth(cartAndApron, other) <= TOKYO_CLASH_TOLERANCE), 'cart and standing space stay clear');
  assert.ok(tokyoVendorFallbackPlan().includes(ramen));
});

test('sheltered oden stands inside the second alley mouth on both detailed and fallback tiers', () => {
  const item = plan.find(item => item.node === 'yatai_oden' && item.alley);
  assert.ok(item);
  const solids = [...tokyoStreamedSlabs(RACE_TRACKS.tokyo.length), ...tokyoStreetInfraPlan().map(tokyoInfraSlabs)];
  const { from, to, side } = TOKYO_SIDE_STREETS[1], centre = (from + to) / 2;
  const { point, right, forward } = trackFrame('tokyo', centre, true);
  const across = new Vector3().fromArray(right).multiplyScalar(side), ahead = new Vector3().fromArray(forward);
  const slabs = slabsOf(item);
  for (const slab of slabs) for (const [corner, x] of slab.xs.entries()) {
    const offset = new Vector3(x - point.x, 0, slab.zs[corner] - point.z), lateral = offset.dot(across);
    assert.ok(Math.abs(offset.dot(ahead)) < (to - from) / 2, `${item.node} stays inside the alley`);
    assert.ok(lateral >= 14.4 && lateral < 19, `${item.node} is between the race lanes and the parked vehicle: ${lateral}`);
  }
  assert.equal(item.height, -.12, 'the alley ground is level with the gutter');
  assert.ok(solids.every(other => clashDepth(slabs, other) <= TOKYO_CLASH_TOLERANCE), 'clear of detailed street props and infrastructure');
  assert.ok(tokyoVendorFallbackPlan().includes(item), 'clear of the Low street and drawn by the fallback');
});

test('nothing stands in a shortcut corridor', () => {
  const road = profileRoad('tokyo');
  for (const item of plan) {
    const [x, z] = road.point(item.at, item.lateral);
    assert.ok(!blocksTokyoShortcut(x, z, 2), `${item.node} at ${item.at}`);
  }
});

test('nothing cuts into the kit layout, another vendor prop or a high-rise on any side', () => {
  const kit = tokyoLayout().filter(item => TOKYO_FOOTPRINTS[item.piece]);
  const hosts = new Set(plan.map(item => item.host).filter(Boolean));
  const mine = plan.map(slabsOf);
  for (const [i, item] of plan.entries()) {
    for (const other of kit) {
      if (other === item.host || Math.abs(other.at - item.at) > 40) continue;
      assert.ok(clashDepth(mine[i], placedSlabs(other, footprintBoxes(other.piece))) <= TOKYO_CLASH_TOLERANCE,
        `${item.node} at ${item.at} cuts into ${other.piece} at ${other.at}`);
    }
    for (let j = i + 1; j < plan.length && plan[j].at - item.at < 12; j++) {
      assert.ok(clashDepth(mine[i], mine[j]) <= TOKYO_CLASH_TOLERANCE, `${item.node} and ${plan[j].node} at ${item.at}`);
    }
  }
  assert.ok(hosts.size > 10, 'wall props name the house they hang on');
});

test('neighbours of one species differ: a row cycles variants, yaw and scale', () => {
  for (const node of TOKYO_STALLS) {
    const row = plan.filter(item => item.node === node);
    const scales = new Set(row.map(item => item.scale[0].toFixed(2)));
    assert.ok(scales.size >= 3, `${node} has ${scales.size} scales`);
  }
  const vending = plan.filter(item => item.node.startsWith('vending_machine'));
  assert.ok(new Set(vending.map(item => item.node)).size >= 2);
  for (const species of ['potted_plant', 'shop_sign', 'paper_lantern']) {
    const names = new Set(plan.filter(item => item.node.startsWith(species)).map(item => item.node));
    assert.ok(names.size >= 2, `${species} has ${names.size} variants`);
  }
});

test('an outdoor unit or a shop sign hangs on its house wall, a vending machine or plant stands on the ground', () => {
  for (const item of plan.filter(item => item.node === 'ac_unit' && !residentialDressing(item) || item.node.startsWith('shop_sign'))) {
    assert.ok(item.host, `${item.node} at ${item.at} has no host`);
    assert.ok((item.height ?? 0) >= 2.6, `${item.node} at ${item.at} hangs at ${item.height}`);
  }
  for (const item of plan.filter(item => !stationDressing(item) && !residentialDressing(item)
    && (item.node.startsWith('vending_machine') || item.node.startsWith('potted_plant')))) {
    assert.ok(!item.host && (item.height ?? 0) === 0, `${item.node} at ${item.at}`);
  }
});

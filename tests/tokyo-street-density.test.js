import test from 'node:test';
import assert from 'node:assert/strict';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { TOKYO_SHORTCUTS, tokyoShortcutFrame } from '../src/tokyo-shortcuts.ts';
import { profileRoad } from '../src/track-profile-road.ts';
import { tokyoUtilityCableRuns } from '../src/tokyo-utility-cables.ts';

// The 2026-12-05 density pass (neighborhood-references.md): the widest blank stretches were the rail
// underpass, Shortcut B's outer side, the worksite and the shop fronts. Each now carries a Tokyo street wall.
const FRONTAGE = new Set(['house_gable', 'house_hip', 'noren_shop']);
const frontage = (side, from, to, near, far, tier = 'high') => tokyoLayout()
  .filter(item => FRONTAGE.has(item.piece) && !item.branch && Math.sign(item.lateral) === side
    && Math.abs(item.lateral) >= near && Math.abs(item.lateral) <= far && item.at >= from && item.at <= to
    && (tier === 'high' || !item.highOnly))
  .map(item => item.at).sort((a, b) => a - b);
const widestGap = (stations, from, to) => Math.max(...[from, ...stations, to].slice(1).map((at, i) => at - [from, ...stations][i]));

test('the rail underpass is lined with narrow homes and shops on both kerbs', () => {
  for (const side of [-1, 1]) {
    const stations = frontage(side, 4880, 5300, 18, 32);
    assert.ok(widestGap(stations, 4880, 5300) <= 45, `side ${side}: ${stations.join(' ')}`);
    assert.ok(frontage(side, 4880, 5300, 18, 32, 'medium').length >= 6, `Medium keeps a sparser wall on side ${side}`);
  }
});

test('Shortcut B has a street wall on the main road and homes on both sides of the viaduct', () => {
  const right = frontage(1, 7150, 8150, 18, 32);
  assert.ok(widestGap(right, 7150, 8150) <= 60, `main-road right side: ${right.join(' ')}`);
  const road = profileRoad('tokyo'), viaduct = TOKYO_SHORTCUTS[1];
  const homes = tokyoLayout().filter(item => item.branch === 'B');
  for (const side of [-1, 1]) assert.ok(homes.filter(item => Math.sign(item.lateral) === side).length >= 10, `viaduct side ${side}`);
  const groundAt = (x, z, at) => {
    let best = Infinity, ground = 0;
    for (let s = at - 200; s <= at + 200; s += 1) {
      const [mx, mz] = road.point(s), d = Math.hypot(mx - x, mz - z);
      if (d < best) { best = d; ground = road.elevation(s) - .12; }
    }
    return ground;
  };
  for (const item of homes) {
    // Each home stands on the street below the viaduct, never on its deck or in the air. It inherits the
    // viaduct's grade, so both ends of its base (local x runs along the road, ±5.3 m) are checked.
    const { point, right, forward } = tokyoShortcutFrame(viaduct, item.at);
    const offsets = [-5.3, 5.3].map(along => {
      const x = point.x + right[0] * item.lateral + forward[0] * along, z = point.z + right[2] * item.lateral + forward[2] * along;
      return point.y + item.height + forward[1] * along - groundAt(x, z, item.at);
    });
    assert.ok(Math.max(...offsets) < .03, `B home @${item.at.toFixed(0)} floats ${Math.max(...offsets).toFixed(2)} m above the street`);
    assert.ok(Math.min(...offsets) > -.4, `B home @${item.at.toFixed(0)} sinks ${Math.min(...offsets).toFixed(2)} m into the street`);
    const x = point.x + right[0] * item.lateral, z = point.z + right[2] * item.lateral;
    assert.ok(road.offset(x, z, 40) >= 24, `B home @${item.at.toFixed(0)} keeps clear of the main road`);
  }
});

test('the worksite has a back street of homes beyond its halls and the outer kerb continues past the tower plaza', () => {
  assert.ok(frontage(1, 3790, 4480, 70, 90).length >= 12, 'back street behind the worksite');
  const outer = frontage(-1, 4160, 4620, 18, 32);
  assert.ok(widestGap(outer, 4160, 4620) <= 60, `outer kerb: ${outer.join(' ')}`);
  // The tower plaza and its approach stay open.
  assert.deepEqual(frontage(-1, 3340, 4140, 18, 60), []);
});

test('shop fronts carry parked bicycles on High only, beside the shop and off the kerb', () => {
  const racks = tokyoLayout().filter(item => item.piece === 'station_bicycle_rack' && (item.at < 4750 || item.at > 5400));
  assert.ok(racks.length >= 12, `${racks.length} shop-front racks`);
  for (const rack of racks) {
    assert.equal(rack.highOnly, true);
    assert.ok(Math.abs(rack.lateral) >= 19.5, `rack @${rack.at.toFixed(0)} at ${rack.lateral}`);
  }
  for (const [from, to] of [[535, 860], [1376, 3080]]) {
    assert.ok(racks.some(rack => rack.at >= from && rack.at < to), `racks near ${from}-${to}`);
  }
});

test('utility wires follow the new Shortcut B street wall', () => {
  const runs = tokyoUtilityCableRuns();
  const near = ([x, , z], at) => {
    const [mx, mz] = profileRoad('tokyo').point(at);
    return Math.hypot(x - mx, z - mz) < 60;
  };
  assert.ok(runs.some(run => [7300, 7600, 7900].some(at => near(run[3], at))), 'a wire span along 7150-8150');
});

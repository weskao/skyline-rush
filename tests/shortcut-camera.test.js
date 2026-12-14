import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { RACE_CAMERA } from '../src/race-camera.ts';
import { FROSTBITE_ID, frostbiteSpanLift } from '../src/courses/frostbite-race.ts';
import { roadLift, roadLookAhead } from '../src/road-look-ahead.ts';
import { TOKYO_BRANCH_LANE, TOKYO_SHORTCUTS, advanceTokyoCar, tokyoDriverFrame } from '../src/tokyo-shortcuts.ts';
import { lookAheadDistance, trackFrame } from '../src/track-paths.ts';

// .claude/rules/shortcut-camera.md: a shortcut keeps the race camera's view. The look-at point is the place the
// car reaches by driving `ahead` metres in its lane, on the main road and on a branch alike.
const world = (car, frame = tokyoDriverFrame(car.tokyoShortcut, car.distance) ?? trackFrame('tokyo', car.distance)) =>
  [frame.point.x + frame.right[0] * car.x, frame.point.z + frame.right[2] * car.x];
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const drive = (car, metres) => { const next = { ...car }; advanceTokyoCar(next, metres); return next; };
const target = (car, reach) => world(car, roadLookAhead('tokyo', car.distance, reach, false, false, car.tokyoShortcut));

for (const branch of TOKYO_SHORTCUTS) for (const reach of [RACE_CAMERA.chase.ahead, RACE_CAMERA.first.ahead]) {
  test(`Tokyo shortcut ${branch.id} keeps the look-at point in the car's lane (${reach} m ahead)`, () => {
    for (const lateral of [0, -2, 2]) {
      let car = drive({ distance: branch.from - 1, altitude: 0, x: -7 + lateral }, 2), last;
      assert.equal(car.tokyoShortcut, branch.id);
      for (let step = 0; step < 4000 && car.distance < branch.to + 80; step++) {
        const point = target(car, reach), there = world(drive(car, reach));
        // Where the bend limiter shortens the reach the point is nearer, still on the car's own line.
        assert.ok(gap(point, there) < reach * .5 + .5, `${branch.id} look-at leaves the road ahead at ${car.distance.toFixed(1)}`);
        if (gap(point, world(car)) > reach - .5) assert.ok(gap(point, there) < .6, `${branch.id} look-at is ${gap(point, there).toFixed(2)} m off the lane at ${car.distance.toFixed(1)}`);
        if (last) assert.ok(gap(point, last) < 6, `${branch.id} look-at jumps ${gap(point, last).toFixed(2)} m at ${car.distance.toFixed(1)}`);
        last = point; car = drive(car, .5);
      }
      assert.equal(car.tokyoShortcut, undefined);
    }
  });
}

test('the old look-at expression swung to the road centre before the rejoin', () => {
  const branch = TOKYO_SHORTCUTS[0], car = drive({ distance: branch.from, altitude: 0, x: -7, tokyoShortcut: undefined }, 0);
  car.tokyoShortcut = branch.id; car.x = 0; car.distance = branch.to - 10;
  const at = car.distance + lookAheadDistance('tokyo', car.distance, 34);
  const old = world(car, tokyoDriverFrame(branch.id, at) ?? trackFrame('tokyo', at));
  assert.ok(gap(old, world(drive(car, 34))) > 6); // the trap this file guards
  assert.ok(gap(target(car, 34), world(drive(car, 34))) < .6);
});

test('off a branch the look-at frame is the main-road one, unchanged', () => {
  for (const [id, distance, extended] of [['tokyo', 1200, false], ['tokyo', 4900, false], ['alpine', 3000, false], ['tokyo', 12000, true]]) {
    assert.deepEqual(roadLookAhead(id, distance, 34, extended, false, undefined),
      trackFrame(id, distance + lookAheadDistance(id, distance, 34, extended), extended));
  }
});

// The rig is eased in main-road space (origin: the main road at the car's odometer). A branch leaves that origin at
// up to tens of m/s, so the eased camera trailed a fast car by metres. world.js carries the rig by roadLift's change.
for (const branch of TOKYO_SHORTCUTS) test(`Tokyo shortcut ${branch.id}: carried by roadLift the car stays in its lane for the rig`, () => {
  let last, far = 0;
  for (let at = branch.from; at <= branch.to; at += 1) {
    const lift = roadLift('tokyo', at, false, false, branch.id), road = trackFrame('tokyo', at).point, car = tokyoDriverFrame(branch.id, at).point;
    const seen = [car.x - road.x - lift[0], car.y - road.y - lift[1], car.z - road.z - lift[2]]; // where the rig sees the car
    assert.ok(Math.abs(Math.hypot(...seen) + TOKYO_BRANCH_LANE) < 1e-6, `${branch.id} at ${at}: the car is ${Math.hypot(...seen).toFixed(2)} m from the origin`);
    if (last) assert.ok(Math.hypot(seen[0] - last[0], seen[1] - last[1], seen[2] - last[2]) < .2, `${branch.id} at ${at}: the car still moves sideways for the rig`);
    last = seen; far = Math.max(far, Math.hypot(...lift));
  }
  assert.ok(far > 20, `the branch leaves the main road by ${far.toFixed(1)} m: the uncarried rig lagged by that speed / 7`);
  for (const end of [branch.from, branch.to]) assert.ok(Math.hypot(...roadLift('tokyo', end, false, false, branch.id)) < .05, 'no step where the branch joins the road');
});

test('roadLift is zero on the main road and Frostbite keeps its span lift', () => {
  for (const [id, distance, extended] of [['tokyo', 1200, false], ['tokyo', 2400, false], ['alpine', 3000, false], ['tokyo', 12000, true]]) {
    assert.deepEqual([...roadLift(id, distance, extended, false, undefined)], [0, 0, 0]);
  }
  for (const [distance, span] of [[900, false], [900, true], [2600, true]]) assert.deepEqual(roadLift(FROSTBITE_ID, distance, false, span), frostbiteSpanLift(distance, span));
});

test('world.js takes its look-at frame from roadLookAhead and carries the rig by roadLift on every map', () => {
  const source = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.match(source, /roadLookAhead\(trackId,\s*distance,\s*view\.ahead/);
  assert.match(source, /nextLift\.fromArray\(roadLift\(trackId, distance, endlessActive, !!car\.span, car\.tokyoShortcut\)\)/);
  assert.doesNotMatch(source, /if \(trackId === FROSTBITE_ID[^\n]*nextLift/); // one carry for every map, not a per-track branch
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { RACE_CAMERA } from '../src/race-camera.ts';
import { roadLookAhead } from '../src/road-look-ahead.ts';
import { TOKYO_SHORTCUTS, advanceTokyoCar, tokyoDriverFrame } from '../src/tokyo-shortcuts.ts';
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

test('world.js takes its look-at frame from roadLookAhead', () => {
  const source = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.match(source, /roadLookAhead\(trackId,\s*distance,\s*view\.ahead/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceRevealFrame, CAR_REVEAL_MS, PAINT_REVEAL_MS, carRevealShot, paintRevealShot } from '../src/acquisition-car-camera.ts';

test('the premiere reads detail, then silhouette, then the destination framing', () => {
  const beats = [];
  for (let ms = 0; ms <= CAR_REVEAL_MS; ms += 10) {
    const { beat } = carRevealShot(ms);
    if (beats.at(-1) !== beat) beats.push(beat);
  }
  assert.deepEqual(beats, ['detail', 'silhouette', 'destination']);
  const detail = carRevealShot(400), silhouette = carRevealShot(2900), destination = carRevealShot(CAR_REVEAL_MS);
  assert.ok(detail.fill > 1 && detail.fov <= 32, 'detail crops into the body on a long lens');
  assert.ok(Math.abs(Math.abs(silhouette.yaw) - Math.PI / 2) < .35 && silhouette.fill < 1, 'silhouette is a full side profile');
  assert.ok(destination.fill < silhouette.fill && destination.fov > detail.fov, 'destination shows the whole car with room');
});

test('one continuous camera: no jump cut anywhere in the premiere', () => {
  let last = carRevealShot(0);
  for (let ms = 1; ms <= CAR_REVEAL_MS; ms++) {
    const next = carRevealShot(ms);
    for (const axis of ['yaw', 'pitch', 'fill', 'focus', 'fov']) {
      const limit = axis === 'fov' ? .05 : .012;
      assert.ok(Math.abs(next[axis] - last[axis]) < limit, `${axis} jumps at ${ms} ms: ${last[axis]} -> ${next[axis]}`);
    }
    last = next;
  }
});

test('regular frames and small gaps retain the authored camera time', () => {
  assert.equal(advanceRevealFrame(960, 30), 990, 'a frame can cross a single beat boundary normally');
  assert.equal(advanceRevealFrame(5200, 900), CAR_REVEAL_MS, 'an already shown hero can finish');
  assert.equal(advanceRevealFrame(1680, 75, true), 1755);
  assert.equal(advanceRevealFrame(4700, 900, true), PAINT_REVEAL_MS);
  assert.equal(advanceRevealFrame(500, -1), 500, 'don’t rewind the presentation clock');
});

test('long frames always leave a drawn frame for each car or paint beat', () => {
  for (const [paint, getShot, expected, length] of [
    [false, carRevealShot, ['signature', 'thrusters', 'profile', 'hero'], CAR_REVEAL_MS],
    [true, paintRevealShot, ['flake', 'clearcoat', 'hero'], PAINT_REVEAL_MS],
  ]) {
    let elapsed = 0;
    const visited = [getShot(elapsed).name];
    for (let frame = 1; frame < expected.length; frame++) {
      elapsed = advanceRevealFrame(elapsed, 10000, paint);
      assert.ok(elapsed < length, 'the unshown final beat plays before the still');
      visited.push(getShot(elapsed).name);
    }
    assert.deepEqual(visited, expected);
    assert.equal(advanceRevealFrame(elapsed, 10000, paint), length);
  }
});

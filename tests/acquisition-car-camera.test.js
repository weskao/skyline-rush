import assert from 'node:assert/strict';
import test from 'node:test';
import { CAR_REVEAL_MS, carRevealShot } from '../src/acquisition-car-camera.ts';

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

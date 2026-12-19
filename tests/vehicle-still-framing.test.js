import test from 'node:test';
import assert from 'node:assert/strict';
import { vehicleStillClip } from '../scripts/vehicle-still-framing.mjs';

test('a wide Garage photograph centres the projected car, not the whole UI', () => {
  const clip = vehicleStillClip({ x: 20, y: 100, width: 800, height: 450 }, {
    inFrame: true, minX: -.58, maxX: .78, minY: -.34, maxY: .46,
  });
  assert.ok(clip);
  assert.ok(Math.abs(clip.x + clip.width / 2 - 460) < .001);
  assert.ok(Math.abs(clip.y + clip.height / 2 - 311.5) < .001);
  assert.equal(clip.width / clip.height, 16 / 9);
});
test('the portrait stage needs room for the complete height of doors and tyres', () => {
  const stage = { x: 16, y: 90, width: 360, height: 400 };
  const bounds = { inFrame: true, minX: -.8, maxX: .8, minY: -.6, maxY: .6 };
  assert.equal(vehicleStillClip(stage, bounds), null, 'pull back instead of cutting off the doors');
  assert.ok(vehicleStillClip(stage, { ...bounds, minY: -.4, maxY: .4 }));
  assert.equal(vehicleStillClip(stage, { ...bounds, inFrame: false }), null);
});

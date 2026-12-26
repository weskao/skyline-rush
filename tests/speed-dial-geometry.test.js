import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPEED_DIAL_CENTER_Y, SPEED_DIAL_REDLINE, SPEED_DIAL_SEGMENTS, speedDialAngle, speedDialArc, speedDialIndexMarks, speedDialNeedle } from '../src/speed-dial-geometry.ts';

test('the shared live needle traverses one continuous, clamped arc', () => {
  const fraction = [-1, 0, .25, .5, .75, 1, 2];
  assert.deepEqual(fraction.map(speedDialAngle), [-96, -96, -48, 0, 48, 96, 96]);
  assert.equal(SPEED_DIAL_SEGMENTS, 24);
});

test('the housing bevel and major marks share the needle origin and arc ends', () => {
  const arc = speedDialArc(90);
  const [, x0, y0, x1, y1] = arc.match(/^M([\d.]+) ([\d.]+) A90 90 0 1 1 ([\d.]+) ([\d.]+)$/).map(Number);
  assert.equal(x0 + x1, 200);
  assert.equal(y0, y1);
  assert.ok(y0 > SPEED_DIAL_CENTER_Y, 'each arc tip ends slightly below center');
  const marks = [...speedDialIndexMarks.matchAll(/M([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+)/g)];
  assert.equal(marks.length, 13);
  assert.deepEqual(marks[6].slice(1).map(Number), [100, SPEED_DIAL_CENTER_Y - 67, 100, SPEED_DIAL_CENTER_Y - 74]);
});

test('the needle is one tapered blade that reaches the segments and never crosses the digits', () => {
  const [left, tip, right] = [...speedDialNeedle.matchAll(/([\d.]+) ([\d.]+)/g)].map(match => match.slice(1).map(Number));
  assert.equal(tip[0], 100);
  assert.equal(left[0] + right[0], 200, 'the blade is symmetric about the dial axis');
  assert.ok(right[0] - left[0] >= 4, 'a blade, not the old tick');
  const radius = ([, y]) => SPEED_DIAL_CENTER_Y - y;
  assert.ok(radius(tip) >= 77 && radius(tip) <= 80, 'the tip meets the segment ring (radius 78-90)');
  assert.ok(radius(left) >= 55, 'the root clears the centred three-digit reading at either end of the scale');
});

test('the redline covers the hot segments and ends with the scale', () => {
  assert.equal(speedDialAngle(SPEED_DIAL_REDLINE), speedDialAngle(18 / (SPEED_DIAL_SEGMENTS - 1)), 'segment 19 is the first hot one');
  const full = speedDialArc(75).match(/[\d.]+/g).map(Number), hot = speedDialArc(75, SPEED_DIAL_REDLINE).match(/[\d.]+/g).map(Number);
  assert.deepEqual(hot.slice(-2), full.slice(-2));
  assert.ok(hot[0] > 100, 'it starts on the right-hand side');
  assert.equal(hot[5], 0, 'an arc under half a turn takes the short way');
});

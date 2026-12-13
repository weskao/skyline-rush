import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPEED_DIAL_CENTER_Y, SPEED_DIAL_SEGMENTS, speedDialAngle, speedDialArc, speedDialIndexMarks } from '../src/speed-dial-geometry.ts';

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

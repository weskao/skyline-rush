import assert from 'node:assert/strict';
import test from 'node:test';
import { CIRCUIT_ID, circuitFrame, writeCircuitLocalPosition } from '../src/circuit-track.ts';
import { trackLocalPosition } from '../src/track-paths.ts';

function original(distance, lateral, altitude, origin) {
  const { point, right, up } = circuitFrame(distance);
  const home = circuitFrame(origin).point;
  return [
    point.x - home.x + right[0] * lateral + up[0] * altitude,
    point.y - home.y + right[1] * lateral + up[1] * altitude,
    point.z - home.z + right[2] * lateral + up[2] * altitude,
  ];
}

test('Harbor direct local positions preserve original math and the caller-owned output', () => {
  const out = [0, 0, 0];
  const verify = (distance, lateral, altitude, origin) => {
    const expected = original(distance, lateral, altitude, origin);
    assert.equal(writeCircuitLocalPosition(distance, lateral, altitude, origin, out), out);
    assert.deepEqual(out, expected);
    assert.equal(trackLocalPosition(CIRCUIT_ID, distance, lateral, altitude, origin, false, out), out);
    assert.deepEqual(out, expected);
    assert.equal(trackLocalPosition(CIRCUIT_ID, distance, lateral, altitude, origin, true, out), out);
    assert.deepEqual(out, expected, 'Harbor wraps regardless of the extension flag');
  };
  const distances = [-Infinity, NaN, Infinity, -2000.000001, -2000, -1999.9999, -0, 0,
    .000001, 99, 1999.99999, 2000, 2000.00001, 6000, 10000, Number.MAX_SAFE_INTEGER];
  for (const distance of distances) for (const origin of distances)
    for (const lateral of [-Infinity, NaN, -12, -0, 0, 12, Infinity])
      for (const altitude of [-Infinity, NaN, -3, -0, 0, 55, Infinity])
        verify(distance, lateral, altitude, origin);
  let state = 37643;
  const random = () => (state = (1664525 * state + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 100000; i++) verify(random() * 14000 - 2000,
    random() * 40 - 20, random() * 40 - 8, random() * 14000 - 2000);
  assert.deepEqual(trackLocalPosition(CIRCUIT_ID, 2000), original(2000, 0, 0, 0));
});

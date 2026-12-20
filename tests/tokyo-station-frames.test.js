import test from 'node:test';
import assert from 'node:assert/strict';
import { stationFrameUpdates } from '../scripts/tokyo-station-frames.mjs';

test('only an actual rendered frame inside the configured station tolerance qualifies', () => {
  assert.deepEqual(stationFrameUpdates([8075,8081,8090], {}, 8078, 2), []);
  assert.deepEqual(stationFrameUpdates([8075,8081,8090], {}, 2595.15, 2), []);
  assert.deepEqual(stationFrameUpdates([2533,2549], {}, 2595.15, 2), []);
  assert.deepEqual(stationFrameUpdates([2533,2549], {}, 2532, 2), [2533]);
  assert.deepEqual(stationFrameUpdates([2533,2549], {}, NaN, 2), []);
});

test('a nearer frame replaces a bracket edge; an equal or worse frame does not', () => {
  const previous = { 8075: { distance: 8073 } };
  assert.deepEqual(stationFrameUpdates([8075,8081], previous, 8074, 2), [8075]);
  assert.deepEqual(stationFrameUpdates([8075,8081], previous, 8077, 2), []);
  assert.deepEqual(stationFrameUpdates([8075,8081], previous, 8081, 2), [8081]);
});

test('Tokyo B station shots stay on the requested side of the rejoin', () => {
  const B = { id: 'B', from: 7210, to: 8080 };
  const stations = [8075, 8081, 8090];
  assert.deepEqual(stationFrameUpdates(stations, {}, 8075, 2, B, null), []);
  assert.deepEqual(stationFrameUpdates(stations, {}, 8074, 2, B, 'B'), [8075]);
  assert.deepEqual(stationFrameUpdates(stations, {}, 8079.9, 2, B, null), []);
  assert.deepEqual(stationFrameUpdates(stations, {}, 8080.65, 2, B, 'B'), []);
  assert.deepEqual(stationFrameUpdates(stations, {}, 8080.65, 2, B, null), [8081]);
  assert.deepEqual(stationFrameUpdates(stations, {}, 8090, 2, B, null), [8090]);
});

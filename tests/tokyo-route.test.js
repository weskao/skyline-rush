import test from 'node:test';
import assert from 'node:assert/strict';
import { trackFrame, trackOverview } from '../src/track-paths.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { parseRecordTrackId, raceLayout, recordTrackId } from '../src/record-layout.ts';

const heading = distance => {
  const [x, , z] = trackFrame('tokyo', distance).forward;
  return Math.atan2(x, -z);
};

test('Tokyo enters the construction return through an S and turns back by 180 degrees', () => {
  assert.equal(RACE_TRACKS.tokyo.length, 10_000);
  assert.ok(heading(3380) - heading(3120) > .4, 'first bend turns right');
  assert.ok(heading(3640) - heading(3380) < -.4, 'second bend turns left');
  assert.ok(Math.abs(heading(4590) - heading(3730) - Math.PI) < .01, 'hairpin reverses direction');
  const points = trackOverview('tokyo', 501);
  assert.equal(points.length, 501);
  for (let d = 4; d <= 10_000; d += 4) {
    const delta = heading(d) - heading(d - 4);
    assert.ok(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) / 4 < .006,
      `curve exceeds the road curvature budget at ${d} m`);
  }
});

test('Tokyo has a straight and level rail envelope, a straight finish, and room between distant road sections', () => {
  const startRail = trackFrame('tokyo', 4880);
  for (let distance = 4900; distance <= 5300; distance += 20) {
    const frame = trackFrame('tokyo', distance);
    assert.equal(frame.point.y, startRail.point.y, `rail floor at ${distance} m`);
    assert.ok(Math.abs(heading(distance) - heading(4880)) < 1e-8, `rail alignment at ${distance} m`);
  }
  assert.ok(Math.abs(heading(10_000) - heading(9400)) < 1e-8, 'final sprint is straight');
  const samples = Array.from({ length: 501 }, (_, i) => trackFrame('tokyo', i * 20).point);
  for (let i = 0; i < samples.length; i += 1) {
    for (let j = i + 10; j < samples.length; j += 1) {
      const a = samples[i], b = samples[j];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 50, `route overlaps at ${i * 20}/${j * 20} m`);
    }
  }
});

test('Tokyo records separate the new driving line from previous layouts in all timed variants', () => {
  assert.equal(recordTrackId('tokyo'), 'tokyo@7');
  assert.equal(recordTrackId('tokyo', { mode: 'endless' }), 'tokyo@4');
  assert.equal(recordTrackId('tokyo', { mode: 'eventlab' }), 'tokyo@4');
  assert.equal(raceLayout('neon', { mode: 'cup', cupTracks: ['canyon', 'tokyo'] }), 11);
  assert.deepEqual(parseRecordTrackId('tokyo@5'), { trackId: 'tokyo', layout: 5 });
});

test('Tokyo residential and viaduct bends follow the neighborhood design bearings', () => {
  for (const [station, degrees] of [[1760, -115], [2140, -43], [7330, 108], [8330, -76]]) {
    assert.ok(Math.abs(heading(station) - degrees * Math.PI / 180) < .005, String(station));
  }
});

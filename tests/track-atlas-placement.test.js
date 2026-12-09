import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasPlans, atlasCorridorClearance } from '../src/track-atlas-placement.ts';
import { TRACK_DETAIL_STATIONS } from '../src/track-detail-look.ts';

test('all twelve atlas maps have safe candidate footprints at all four stations', () => {
  for (const [id, stations] of Object.entries(TRACK_DETAIL_STATIONS)) {
    const plans = atlasPlans(id);
    assert.equal(plans.length, 4, id);
    for (const [i, options] of plans.entries()) {
      assert.ok(options.length > 0, `${id} station ${i}`);
      for (const p of options) {
        assert.ok(p.metres >= stations[i][0]);
        assert.ok(Number.isFinite(p.x + p.y + p.z + p.yaw));
        assert.ok(atlasCorridorClearance(id,p.x,p.z) >= 12, `${id} station ${i}: full footprint must be outside surrounding courses`);
      }
    }
    assert.equal(atlasPlans(id), plans, 'reuse immutable station candidates');
  }
  for (const id of ['coast','neon','spiral','tokyo','__proto__']) assert.deepEqual(atlasPlans(id), []);
});

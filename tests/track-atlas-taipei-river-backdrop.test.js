import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Scene } from 'three';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';
import { TAIPEI_RIVER_WATER_Y } from '../src/taipei-riverbank.ts';
import { trackPoint } from '../src/track-paths.ts';

test('the shared backdrop stays below the finite Taipei river without changing other horizons', () => {
  const { sea, updateSky } = createClassicBackdrop(new Scene(), new BoxGeometry(), () => {});
  const renderFloor = (track, distance, quality = 'high', endless = false, preset = 'track') => {
    const origin = trackPoint(track, distance, true);
    updateSky(track, preset, endless, quality, 80, distance, origin);
    return { fallback: sea.position.y, water: TAIPEI_RIVER_WATER_Y - origin.y };
  };
  for (const distance of [8528, 7920, 9420, 10000, 10120]) {
    for (const quality of ['low', 'medium', 'high']) {
      const { fallback, water } = renderFloor('taipei', distance, quality, false, 'sunny');
      assert.ok(fallback <= water - .2, `flat backdrop hides authored water at ${distance}/${quality}: ${fallback} versus ${water}`);
    }
  }
  assert.equal(renderFloor('taipei', 5000).fallback, -6);
  assert.equal(renderFloor('taipei', 6040).fallback, -6);
  assert.equal(renderFloor('taipei', 8528, 'high', true).fallback, -6);
  assert.equal(renderFloor('taipei', 10820).fallback, -6);
  assert.equal(renderFloor('tokyo', 8528).fallback, -6);
});

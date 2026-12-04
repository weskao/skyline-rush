import test from 'node:test';
import assert from 'node:assert/strict';
import { pickupHaloLevel, pickupNearScale, pickupVisibilityCaps, pickupVisibilityScale, pickupTargetPixels } from '../src/pickup-visibility.js';
import { PICKUP_HALO_SCALE } from '../src/pickup-aura.js';

test('near pickups retain their authored size; mid-range compensation is smooth and bounded', () => {
  const scale = depth => pickupVisibilityScale(depth, 320, 2, 28, 1.65);
  assert.equal(scale(0), 1);
  assert.equal(scale(30), 1);
  assert.ok(scale(60) > 1 && scale(60) < 1.65);
  assert.ok(scale(100) >= scale(60));
  assert.equal(scale(900), 1.65);
  assert.ok(Math.abs(scale(30.01) - scale(30)) < .001);
  assert.ok(Math.abs(scale(99.99) - scale(100)) < .001);
});

test('CSS viewport and projection control visibility independently of render quality and DPR', () => {
  assert.equal(pickupTargetPixels(.6, 844), 24);
  assert.equal(pickupTargetPixels(1.8, 390), 28);
  assert.equal(pickupTargetPixels(1.5, 768), 24);
  assert.ok(pickupVisibilityScale(75, 300, 2, 28, 1.65) > pickupVisibilityScale(75, 900, 2, 24, 1.65));
  assert.equal(pickupVisibilityScale(120, 0, 2, 24, 1.65), 1);
  assert.equal(pickupVisibilityScale(NaN, 320, 2, 24, 1.65), 1);
  assert.equal(pickupVisibilityScale(-100, 320, 2, 24, 1.65), 1);
});

test('a bounded halo can remain more visible than the model at long range', () => {
  assert.equal(pickupVisibilityScale(500, 320, 3, 28, 2.5), 2.5);
  assert.ok(pickupVisibilityScale(150, 320, 3, 28, 2.5) >= 1.65);
});

test('projected pickup and halo never shrink as a fixed camera approaches', () => {
  // Sweep all practical silhouette sizes, viewport/FOV scales and model/halo caps.
  for (const pixelsPerMetre of [180, 320, 600, 1100]) {
    for (const worldSize of [1.4, 2, 3, 5, 8]) {
      for (const [target, cap] of [[24, 1.65], [28, 1.65], [43.2, 2.5], [50.4, 2.5]]) {
        let previous = 0;
        for (let depth = 900; depth >= 5; depth -= .5) {
          const projected = pixelsPerMetre * worldSize * pickupVisibilityScale(depth, pixelsPerMetre, worldSize, target, cap) / depth;
          assert.ok(projected >= previous - 1e-9, `shrinks at ${depth} m: ${previous} -> ${projected} px (${pixelsPerMetre}, ${worldSize}, ${target}, ${cap})`);
          previous = projected;
        }
      }
    }
  }
});

test('short landscape viewports get a higher compensation cap; taller viewports share the raised base cap', () => {
  const desktop = pickupVisibilityCaps(900), portrait = pickupVisibilityCaps(852), tablet = pickupVisibilityCaps(1180);
  const landscape = pickupVisibilityCaps(393);
  assert.deepEqual(portrait, desktop);
  assert.deepEqual(tablet, desktop);
  assert.ok(desktop.model > 1.65, 'every device reaches further than before');
  assert.ok(landscape.model > desktop.model && landscape.halo > desktop.halo);
  assert.ok(landscape.model <= 3 && landscape.halo <= 4.2, 'bounded so a far item never towers over the road');
  assert.deepEqual(pickupVisibilityCaps(0), desktop);
  assert.deepEqual(pickupVisibilityCaps(NaN), desktop);
  // A cell on a 393 px landscape phone (57° FOV) at 150 m: was about 8 CSS px under the 1.65 cap.
  const ppm = 393 / (2 * Math.tan(57 * Math.PI / 360)), size = 2;
  assert.ok(ppm * size * pickupVisibilityScale(150, ppm, size, 28, landscape.model) / 150 >= 12);
});

test('large pickups ease back mid-range on portrait only, at full size by collection depth', () => {
  assert.equal(pickupNearScale(12, .46, 'overcharge'), 1);
  assert.equal(pickupNearScale(8, .46, 'tank'), 1);
  assert.ok(pickupNearScale(25, .46, 'overcharge') < .9);
  assert.ok(pickupNearScale(25, .46, 'overcharge') >= .85);
  assert.equal(pickupNearScale(80, .46, 'overcharge'), 1);
  assert.equal(pickupNearScale(25, 1.6, 'overcharge'), 1, 'landscape and desktop keep the authored size');
  assert.equal(pickupNearScale(25, .46, 'cell'), 1, 'small items stay as they are');
  assert.equal(pickupNearScale(NaN, .46, 'tank'), 1);
  let previous = 0;
  for (let depth = 120; depth >= 5; depth -= .25) {
    const projected = pickupNearScale(depth, .46, 'overcharge') / depth;
    assert.ok(projected >= previous - 1e-12, `shrinks at ${depth} m`);
    previous = projected;
  }
});

test('the halo brightens under dark atmospheres and stays put in daylight', () => {
  const day = pickupHaloLevel(.82, .88, .95), dusk = pickupHaloLevel(.58, .46, .54), night = pickupHaloLevel(.03, .07, .13);
  assert.ok(night > dusk && dusk > day);
  assert.ok(day >= 1 && day < 1.15);
  assert.ok(night <= 1.6);
  assert.equal(pickupHaloLevel(NaN, 0, 0), 1);
});

test('the halo never outgrows the model at range, so it cannot wash over the car ahead', () => {
  // Was 2.6x the model with a 2.8x (4.06x on a short landscape phone) range cap: about 10x the model at 150 m.
  for (const height of [0, NaN, 340, 393, 500, 720, 852, 900, 1180]) {
    const { model, halo } = pickupVisibilityCaps(height);
    assert.equal(halo, model, `halo cap follows the model cap at ${height} px`);
  }
  assert.ok(PICKUP_HALO_SCALE <= 1.7, `halo is ${PICKUP_HALO_SCALE}x the model`);
});

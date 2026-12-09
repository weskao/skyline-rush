import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { pausedRace, place } from './helpers/traffic-browser.js';

// Traffic draws as instanced meshes (src/traffic-fleet.ts): its draw calls are fixed, whatever the car count. Each
// traffic car used to be a makeCar() group of its own: 15 visible meshes per car, 129 to 430 calls in a Neon race.
// Three styles x seven materials; the wet-road mirror pass draws only the two unlit lamp materials per style.
const TRAFFIC_CALLS = 21, MIRROR_CALLS = 6, POOL = 108; // 108: Neon with the double-traffic daily modifier

test('Neon traffic costs a fixed number of draw calls at any car count', async ({ gameplayPage: page, gameplayURL }) => {
  // Like the wet-road case below, High on SwiftShader needs time to settle the real chase camera.
  test.setTimeout(ciTimeout(120000));
  await pausedRace(page, gameplayURL, 'neon');
  const none = await place(page, 0, POOL);
  const calls = [];
  for (const shown of [3, 12, 54, POOL]) calls.push(await place(page, shown, POOL) - none);
  // High draws Neon's wet streets, so its mirror pass redraws the lamps too (src/wet-reflection.ts).
  const fixed = TRAFFIC_CALLS + MIRROR_CALLS;
  expect(calls, 'traffic draw calls with 3, 12, 54 and 108 cars in view').toEqual([fixed, fixed, fixed, fixed]);
  expect(await place(page, 0, POOL), 'no car in view draws nothing').toBe(none);
});

test.describe('High quality wet road', () => {
  test('the mirror pass draws traffic lamps instanced too', async ({ gameplayPage: page, gameplayURL }) => {
    test.setTimeout(ciTimeout(120000));
    await pausedRace(page, gameplayURL, 'coast');
    await expect(page.locator('#world')).toHaveAttribute('data-coast-road', 'high', { timeout: ciTimeout(60000) });
    await page.evaluate(() => {
      const { camera, composer, renderer, scene } = window.gameScene;
      const fleet = scene.getObjectByName('Traffic'), draw = renderer.renderBufferDirect, render = composer.render;
      // Scope the counters to traffic in one frame so unrelated rain and scenery draws cannot change the baseline.
      let counts;
      composer.render = function (...args) {
        counts = { main: 0, mirror: 0 };
        render.apply(this, args);
        window.trafficDraws = counts;
      };
      renderer.renderBufferDirect = function (view, scene, geometry, material, object, group) {
        if (counts && object.parent === fleet) counts[view === camera ? 'main' : 'mirror']++;
        return draw.call(this, view, scene, geometry, material, object, group);
      };
      const race = window.gameplay.race;
      race.mode = 'free';
      race.session = { ...race.session, presentation: { visualPreset: 'rain' } };
    });
    for (const shown of [0, 6, 72]) {
      await place(page, shown, 72);
      await expect.poll(() => page.evaluate(() => window.trafficDraws), { message: `${shown} cars in view` })
        .toEqual(shown ? { main: TRAFFIC_CALLS, mirror: MIRROR_CALLS } : { main: 0, mirror: 0 });
    }
  });
});

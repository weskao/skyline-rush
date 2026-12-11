import { test } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';
import { frames, hold, raceTokyo } from './helpers/tokyo-race.js';

// Real WebGL evidence for the rail and station refinements: the High-only trim is drawn in the real Tokyo race on
// High and Ultra, Medium keeps the kit without it (no Medium triangles added), Low and a failed kit load keep the
// lightweight scene. RAIL_STATION_SHOTS=<dir> also writes the review captures (scene-review/tokyo-rail-station).
const TRIM = ['rail_span_detail', 'rail_span_lights', 'station_bicycle_shed'];
const KIT = ['rail_span', 'station_stair_canopy', 'station_kiosk', 'station_wayfinding_pylon'];
const SHOTS = process.env.RAIL_STATION_SHOTS;
// Review captures keep full resolution even under CI=1, whose slow-runner budgets a loaded host needs.
if (SHOTS) test.use({ deviceScaleFactor: 1 });
// [name, race distance, lane x]: the near station forecourt, under the deck, the far station forecourt.
const VIEWS = [['approach', 4800, -5], ['underpass', 4990, 0], ['exit', 5312, 5]];

/** Instances drawn per kit piece name (visible instanced batches only). */
const drawn = page => page.evaluate(names => {
  const count = Object.fromEntries(names.map(name => [name, 0]));
  window.gameScene.scene.traverseVisible(mesh => { if (mesh.isInstancedMesh && mesh.name in count) count[mesh.name] += mesh.count; });
  return count;
}, [...KIT, ...TRIM]);

/** Seats the car at every view, captures it when asked, and returns the most instances each piece drew. */
async function tour(page, label) {
  const most = {};
  for (const [view, distance, x] of VIEWS) {
    await hold(page, { distance, x, speed: 0, altitude: 0 });
    await frames(page, 100); // the chase camera eases to its rig for about 1.6 s
    for (const [name, count] of Object.entries(await drawn(page))) most[name] = Math.max(most[name] ?? 0, count);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-${view}.jpeg`, type: 'jpeg', quality: 82 });
  }
  await page.evaluate(() => cancelAnimationFrame(window.deckPin));
  return most;
}

const watchErrors = page => { const errors = []; page.on('pageerror', error => errors.push(error.message)); return errors; };

for (const [name, viewport, hasTouch] of [
  ['desktop', { width: 1440, height: 900 }, false],
  ['phone-portrait', { width: 390, height: 844 }, true],
  ['phone-landscape', { width: 844, height: 390 }, true],
]) test.describe(`tokyo rail station ${name}`, () => {
  test.use({ viewport, hasTouch });

  test('High draws the viaduct and station trim in the real race', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(150_000));
    const errors = watchErrors(page);
    await raceTokyo(page, 'high');
    const most = await tour(page, `${name}-high`);
    for (const piece of [...KIT, ...TRIM]) expect(most[piece], `${piece}: ${JSON.stringify(most)}`).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});

test.describe('tokyo rail station tiers', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Ultra draws the same trim as High', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(150_000));
    const errors = watchErrors(page);
    await raceTokyo(page, 'ultra');
    const most = await tour(page, 'desktop-ultra');
    for (const piece of [...KIT, ...TRIM]) expect(most[piece], `${piece}: ${JSON.stringify(most)}`).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('Medium keeps the kit and draws none of the High trim', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(150_000));
    const errors = watchErrors(page);
    await raceTokyo(page, 'medium');
    const most = await tour(page, 'desktop-medium');
    for (const piece of KIT) expect(most[piece], `${piece}: ${JSON.stringify(most)}`).toBeGreaterThan(0);
    for (const piece of TRIM) expect(most[piece], `${piece} is High only`).toBe(0);
    expect(errors).toEqual([]);
  });

  test('Low keeps the lightweight scene', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(150_000));
    const errors = watchErrors(page);
    await raceTokyo(page, 'low');
    const most = await tour(page, 'desktop-low');
    expect(Object.values(most).every(count => count === 0), JSON.stringify(most)).toBe(true);
    expect(errors).toEqual([]);
  });

});

test.describe('tokyo rail station fallback', () => {
  // A service worker would serve the kit from its pack cache, past page.route.
  test.use({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });

  test('a failed kit load keeps the fallback scene on High', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(150_000));
    const errors = watchErrors(page);
    await page.route(url => url.pathname.endsWith('/tokyo-afterdark.glb'), route => route.abort());
    await raceTokyo(page, 'high');
    const most = await tour(page, 'desktop-fallback');
    expect(Object.values(most).every(count => count === 0), JSON.stringify(most)).toBe(true);
    expect(errors).toEqual([]);
  });
});

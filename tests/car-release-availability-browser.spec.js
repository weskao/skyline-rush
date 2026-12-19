import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';
import { test, gotoHome, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint, WAVE3_DEMO_STORAGE_PREFIX } from '../src/wave3-demo-storage.ts';

for (const [label, viewport] of [
  ['desktop', { width: 1280, height: 720 }],
  ['portrait', { width: 390, height: 844 }],
  ['landscape', { width: 844, height: 390 }],
]) test.describe(`Solar release visibility ${label}`, () => {
  test.use({ viewport, reducedMotion: 'reduce', hasTouch: viewport.width < 1000 });
  test('old ownership and selected paint expose no Solar cards, offers, previews or models', async ({ page }, info) => {
    test.setTimeout(ciTimeout(90000));
    const old = createWave3LocalDemo().getCheckpoint();
    const key = WAVE3_DEMO_STORAGE_PREFIX + 'guest';
    const raw = encodeWave3DemoCheckpoint({ ...old, snapshot: { ...old.snapshot, demoInventory: ['solar-vortex-gt'] } }, Date.now());
    const requests = [];
    page.on('pageerror', error => console.error('[Solar page error]', error.message));
    page.on('response', response => { if (response.status() >= 400) console.error('[Solar HTTP error]', response.status(), new URL(response.url()).pathname); });
    page.on('request', req => { if (/(?:\/models\/cars\/solar-vortex-gt\/|\/feature-assets\/[^?]*(?:solar-vortex-gt|eclipse-yellow))/.test(req.url())) requests.push(req.url()); });
    await page.addInitScript(({ key, raw }) => {
      localStorage.setItem(key, raw);
      localStorage.setItem('skyline-rush-car', '"solar-vortex-gt"');
      localStorage.setItem('skyline-rush-paint', '"eclipse-yellow"');
      localStorage.setItem('skyline-rush-car-paints', '{"solar-vortex-gt":"eclipse-yellow"}');
      localStorage.setItem('skyline-rush-vfx', '{"quality":"low","enabled":false}');
    }, { key, raw });
    await gotoHome(page);
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await openGarage(page);
    const garage = page.locator('#garage-screen');
    await expect(garage.locator('[data-car]')).toHaveCount(4);
    await expect(garage.locator('[data-car="roadster"]')).toHaveAttribute('data-car-equipped', 'true');
    await expect(garage.locator('[data-car="solar-vortex-gt"], [data-car-offer="solar-vortex-gt"], [data-paint="eclipse-yellow"]')).toHaveCount(0);
    await openGarageSection(page, 'paints');
    await expect(garage).not.toContainText(/Solar Vortex|日渦|Solar Sprint|曜黑競速黃/);
    await page.screenshot({ path: info.outputPath('release-hidden.png') });
    expect(requests).toEqual([]);
    expect(await page.evaluate(key => ({ car: localStorage.getItem('skyline-rush-car'), paint: localStorage.getItem('skyline-rush-paint'), inventory: JSON.parse(localStorage.getItem(key)).snapshot.demoInventory }), key))
      .toEqual({ car: '"solar-vortex-gt"', paint: '"eclipse-yellow"', inventory: ['solar-vortex-gt'] });
  });
});

import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';
import { test, gotoHome, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { CARS } from '../src/car-catalog.ts';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint, WAVE3_DEMO_STORAGE_PREFIX } from '../src/wave3-demo-storage.ts';

for (const [label, viewport] of [
  ['desktop', { width: 1280, height: 720 }],
  ['portrait', { width: 390, height: 844 }],
  ['landscape', { width: 844, height: 390 }],
]) test.describe(`Solar release visibility ${label}`, () => {
  test.use({ viewport, reducedMotion: 'reduce', hasTouch: viewport.width < 1000 });
  for (const owned of [false, true]) test(owned ? 'a save from before the release gets its car and paint back'
    : 'a new player sees the car, its price and its paint', async ({ page }, info) => {
    test.setTimeout(ciTimeout(90000));
    const key = WAVE3_DEMO_STORAGE_PREFIX + 'guest';
    if (owned) {
      const old = createWave3LocalDemo().getCheckpoint();
      const raw = encodeWave3DemoCheckpoint({ ...old, snapshot: { ...old.snapshot, demoInventory: ['solar-vortex-gt'] } }, Date.now());
      await page.addInitScript(({ key, raw }) => {
        localStorage.setItem(key, raw);
        localStorage.setItem('skyline-rush-car', '"solar-vortex-gt"');
        localStorage.setItem('skyline-rush-car-paints', '{"solar-vortex-gt":"eclipse-yellow"}');
      }, { key, raw });
    }
    await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', '{"quality":"low","enabled":false}'));
    await gotoHome(page);
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await openGarage(page);
    const garage = page.locator('#garage-screen'), card = garage.locator('[data-car="solar-vortex-gt"]');
    await expect(garage.locator('[data-car]')).toHaveCount(Object.keys(CARS).length);
    await expect(card).toHaveAttribute('data-car-access', owned ? 'owned' : 'locked');
    await expect(card).toHaveAttribute('data-car-equipped', String(owned));
    await card.scrollIntoViewIfNeeded(); // the last card starts offscreen on phones, and its picture loads lazily
    await expect(card.locator('.artwork-img')).toHaveJSProperty('naturalWidth', 432);
    if (!owned) {
      await card.click();
      await expect(card).toHaveAttribute('data-car-preview', 'true');
      await expect(garage.locator('[data-car-offer="solar-vortex-gt"] [data-car-buy]')).toContainText('1,400');
    }
    await page.screenshot({ path: info.outputPath('solar-car.png') });
    await openGarageSection(page, 'paints');
    const paint = garage.locator('[data-paint="eclipse-yellow"]');
    await expect(paint).toBeEnabled();
    await paint.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('solar-paint.png') });
    if (owned) expect(await page.evaluate(() => localStorage.getItem('skyline-rush-car'))).toBe('"solar-vortex-gt"');
  });
});

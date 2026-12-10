import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';

test.use({ lowGraphics: false, viewport: { width: 900, height: 600 } });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false })));
});

test('finish camera offers Skip and preserves the recorded result on release', async ({ gameplayPage: page }, info) => {
  test.setTimeout(120_000);
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: 35_000 });
  await page.evaluate(async () => {
    const race = window.gameplay.race;
    const overlay = document.querySelector('#race-overlay');
    const skip = document.querySelector('#skip-finish-cinematic');
    const observer = new MutationObserver(() => {
      if (skip.hidden) return;
      observer.disconnect();
      window.finishCameraEvidence = { result: structuredClone(race.result), elapsed: race.elapsed, hidden: overlay.hidden };
      skip.focus({ preventScroll: true });
      skip.click();
    });
    observer.observe(skip, { attributes: true, attributeFilter: ['hidden'] });
    const { finishRace } = await import('/src/race-finish.js');
    for (const rival of race.rivals) rival.finishTime = 55;
    race.elapsed = 79.68;
    Object.assign(race.player, { distance: race.length, speed: 60 });
    if (race.course) race.course.cars.get('YOU').travel.finished = true;
    finishRace(race, race.length - 10, 1 / 60);
  });
  await expect(page.locator('#race-overlay')).toBeVisible({ timeout: 24_000 });
  await expect(page.locator('#skip-finish-cinematic')).toBeHidden();
  const official = await page.evaluate(() => window.finishCameraEvidence);
  expect(official.hidden).toBe(true);
  expect(official.result.position).toBeGreaterThan(1);
  expect(await page.evaluate(() => {
    const { result, elapsed } = window.gameplay.race;
    return { result, elapsed };
  })).toEqual({ result: official.result, elapsed: official.elapsed });
  const active = await page.evaluate(() => document.querySelector('#race-overlay').contains(document.activeElement));
  expect(active).toBe(true);
  await page.screenshot({ path: info.outputPath('cinematic-finish-result.png') });
});

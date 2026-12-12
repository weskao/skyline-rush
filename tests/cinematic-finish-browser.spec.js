import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes, clickLobbyOption } from './helpers/home-lobby.js';

test.use({ lowGraphics: false, viewport: { width: 900, height: 600 } });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false })));
});

async function finishRoute(page, skipFilm) {
  return page.evaluate(async skipFilm => {
    const race = window.gameplay.race;
    const overlay = document.querySelector('#race-overlay');
    const skip = document.querySelector('#skip-finish-cinematic');
    const observer = new MutationObserver(() => {
      if (skip.hidden) return;
      observer.disconnect();
      const bounds = skip.getBoundingClientRect();
      window.finishCameraEvidence = { result: structuredClone(race.result), elapsed: race.elapsed, hidden: overlay.hidden, height: bounds.height, bottom: bounds.bottom };
      if (skipFilm) {
        skip.focus({ preventScroll: true });
        skip.click();
      }
    });
    observer.observe(skip, { attributes: true, attributeFilter: ['hidden'] });
    const { crossedFinishLine, finishRace } = await import('/src/race-finish.js');
    for (const rival of race.rivals) rival.finishTime = 55;
    race.elapsed = 79.68;
    Object.assign(race.player, { distance: race.length, speed: 60 });
    if (race.course) race.course.cars.get('YOU').travel.finished = true;
    finishRace(race, race.length - 10, 1 / 60);
    return { result: structuredClone(race.result), crossed: crossedFinishLine(race.result) };
  }, skipFilm);
}

async function verifyFinish(page, info, sceneHeight) {
  test.setTimeout(ciTimeout(120_000));
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(35_000) });
  expect((await finishRoute(page, true)).crossed).toBe(true);
  await expect(page.locator('#race-overlay')).toBeVisible({ timeout: ciTimeout(24_000) });
  await expect(page.locator('#skip-finish-cinematic')).toBeHidden();
  const official = await page.evaluate(() => window.finishCameraEvidence);
  expect(official.hidden).toBe(true);
  if (sceneHeight) {
    expect(official.height).toBeGreaterThanOrEqual(44);
    expect(official.bottom).toBeLessThanOrEqual(sceneHeight);
  }
  expect(official.result.position).toBeGreaterThan(1);
  expect(await page.evaluate(() => {
    const { result, elapsed } = window.gameplay.race;
    return { result, elapsed };
  })).toEqual({ result: official.result, elapsed: official.elapsed });
  const active = await page.evaluate(() => document.querySelector('#race-overlay').contains(document.activeElement));
  expect(active).toBe(true);
  await page.screenshot({ path: info.outputPath('cinematic-finish-result.png') });
}

test('finish camera offers Skip and preserves the recorded result on release', async ({ gameplayPage: page }, info) => {
  await verifyFinish(page, info);
});

test('first-person crosses the route without waiting on an unseen finish film', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(120_000));
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(35_000) });
  const camera = page.locator('#camera-button');
  await camera.click();
  await expect(camera).toHaveAttribute('aria-pressed', 'true');

  const official = await finishRoute(page, false);
  expect(official.crossed).toBe(true);
  await expect(page.locator('#race-overlay')).toBeVisible({ timeout: ciTimeout(24_000) });
  await expect(page.locator('#skip-finish-cinematic')).toBeHidden();
  expect(await page.evaluate(() => window.finishCameraEvidence)).toBeUndefined();
  expect(await page.evaluate(() => window.gameplay.race.result)).toEqual(official.result);
  await expect(camera).toHaveAttribute('aria-pressed', 'true');
});

test.describe('tabletop fold', () => {
  test.use({ viewport: { width: 620, height: 840 } });
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const segments = [{ left: 0, top: 0, width: 620, height: 408 }, { left: 0, top: 432, width: 620, height: 408 }];
      Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
    });
  });
  test('finish Skip stays with the scene without changing the recorded result', async ({ gameplayPage: page }, info) => {
    await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'horizontal');
    await verifyFinish(page, info, 408);
  });
});

test('a timed stunt session shows its official result without a finish-line film', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(120_000));
  await openLobbyModes(page);
  await clickLobbyOption(page, 'button[data-race-mode="stunt"]');
  await expect(page.locator('body')).toHaveAttribute('data-race-mode', 'stunt');
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(35_000) });
  const official = await page.evaluate(async () => {
    const { finishRace } = await import('/src/race-finish.js');
    const race = window.gameplay.race;
    const skip = document.querySelector('#skip-finish-cinematic');
    window.finishSkipWasPresented = false;
    new MutationObserver(() => { if (!skip.hidden) window.finishSkipWasPresented = true; })
      .observe(skip, { attributes: true, attributeFilter: ['hidden'] });
    race.elapsed = race.stuntLimit;
    finishRace(race, race.player.distance, 1 / 60);
    return structuredClone(race.result);
  });
  expect(official.endReason).toBe('timer');
  await expect(page.locator('#race-overlay')).toBeVisible({ timeout: ciTimeout(24_000) });
  await expect(page.locator('#skip-finish-cinematic')).toBeHidden();
  expect(await page.evaluate(() => window.finishSkipWasPresented)).toBe(false);
  expect(await page.evaluate(() => window.gameplay.race.result)).toEqual(official);
});

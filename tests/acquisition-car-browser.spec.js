import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { CARS } from '../src/car-catalog.ts';
import { GARAGE_CARS_COPY } from '../src/locales/garage-cars.ts';

test.use({ keepAcquisitionOpen: true });

const fixture = (url, zh = false) => url + 'tests/fixtures/acquisition-reveal.html' + (zh ? '?zh' : '');

test('the shared reveal plays the actual vehicle and holds the final angle', async ({ page, gameplayURL }) => {
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.goto(fixture(gameplayURL));
  await page.getByRole('button', { name: 'Present reward' }).click();
  const dialog = page.locator('#acquisition-reveal');
  const stage = dialog.locator('[data-cinematic]');
  await expect(dialog.getByRole('heading', { name: 'Vantaire GT' })).toBeVisible();
  await expect(stage).toHaveCount(1);
  await expect(stage).toHaveAttribute('data-shot', 'hero', { timeout: ciTimeout(26000) });
  await expect(dialog.locator('.acquisition-hero')).toHaveAttribute('data-reveal-shot', 'hero');
  await expect.poll(() => page.evaluate(() => window.revealCues.map(([name]) => name))).toEqual([
    'acquisition-car', 'acquisition-car-signature', 'acquisition-car-thrusters',
    'acquisition-car-profile', 'acquisition-car-hero',
  ]);
  await expect(stage).toHaveAttribute('data-cinematic', 'still');
  await expect(dialog.getByRole('button', { name: 'Continue' })).toBeInViewport();
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(stage.locator('canvas')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.revealCues.slice(-2).map(([name]) => name)))
    .toEqual(['acquisition-stop', 'acquisition-item']);
});

test('one long animation frame preserves every acquisition shot and its matching cue', async ({ page, gameplayURL }) => {
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let signatureFrame;
    let offset = 0;
    window.revealFrameGap = 0;
    window.revealShots = [];
    const stage = () => document.querySelector('#acquisition-reveal [data-cinematic]');
    new MutationObserver(() => {
      const shot = stage()?.dataset.shot;
      if (shot && window.revealShots.at(-1) !== shot) window.revealShots.push(shot);
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-shot'] });
    window.requestAnimationFrame = callback => raf(time => {
      // One synthetic long frame, observed by every callback on the same rAF timestamp.
      // Keep timestamps monotonic afterwards without sleeping or blocking the browser.
      if (!offset && signatureFrame !== undefined && time > signatureFrame) {
        offset = 2300;
        window.revealFrameGap = time - signatureFrame + offset;
      }
      callback(time + offset);
      if (stage()?.dataset.shot === 'signature') signatureFrame ??= time;
    });
  });
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.goto(fixture(gameplayURL));
  await page.getByRole('button', { name: 'Present reward' }).click();
  const stage = page.locator('#acquisition-reveal [data-cinematic]');
  await expect(stage).toHaveAttribute('data-cinematic', 'still', { timeout: ciTimeout(26000) });
  const trace = await page.evaluate(() => ({
    frameGap: window.revealFrameGap,
    shots: window.revealShots,
    cues: window.revealCues.map(([name]) => name),
  }));
  expect(trace.frameGap).toBeGreaterThanOrEqual(2300);
  expect(trace.shots).toEqual(['signature', 'thrusters', 'profile', 'hero']);
  expect(trace.cues).toEqual([
    'acquisition-car', 'acquisition-car-signature', 'acquisition-car-thrusters',
    'acquisition-car-profile', 'acquisition-car-hero',
  ]);
});

test('vehicle title and continue fit in both mobile orientations with reduced motion', async ({ page, gameplayURL }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(fixture(gameplayURL, true));
  await page.getByRole('button', { name: 'Present reward' }).click();
  const dialog = page.locator('#acquisition-reveal');
  for (const viewport of [{ width: 390, height: 844 }, { width: 740, height: 360 }]) {
    await page.setViewportSize(viewport);
    await expect(dialog.getByRole('heading', { name: '夜鋒 GT' })).toBeInViewport();
    await expect(dialog.getByRole('button', { name: '繼續' })).toBeInViewport();
    await expect(dialog.locator('canvas')).toHaveCount(0);
    await expect(dialog.locator('.acquisition-art')).toHaveJSProperty('naturalWidth', 432);
  }
});

test('another catalog vehicle uses the same shots with its own model', async ({ page, gameplayURL }) => {
  const request = page.waitForResponse(response => response.url().endsWith('/models/cars/roadster2/roadster2.glb'));
  await page.goto(fixture(gameplayURL) + '?roadster');
  await page.getByRole('button', { name: 'Present reward' }).click();
  expect((await request).ok()).toBe(true);
  const hero = page.locator('[data-car-showcase="roadster"]');
  await expect(hero.getByRole('heading', { name: 'Stratosway R2' })).toBeVisible();
  await expect(hero.locator('[data-cinematic]')).toHaveAttribute('data-shot', 'hero', { timeout: ciTimeout(20000) });
});

test('a failed car model fetch restores the card art and leaves Continue available', async ({ page, gameplayURL }) => {
  await page.route('**/models/cars/crimson-gt/*.glb', route => route.fulfill({ status: 404 }));
  await page.goto(fixture(gameplayURL));
  await page.getByRole('button', { name: 'Present reward' }).click();
  const dialog = page.locator('#acquisition-reveal');
  await expect(dialog.locator('[data-cinematic]')).toHaveAttribute('data-cinematic', 'static');
  await expect(dialog.locator('.acquisition-art')).toBeVisible();
  await expect(dialog.locator('.acquisition-art')).toHaveJSProperty('naturalWidth', 432);
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(dialog.getByRole('heading', { name: 'Collection token' })).toBeVisible();
});

const filmed = ['roadster', 'crimson-gt']; // covered above
for (const [car, locale, model, title] of Object.entries(CARS).filter(([id]) => !filmed.includes(id)).map(([id, { model }], i) => {
  const locale = i % 2 ? 'en' : 'zh-TW';
  return [id, locale, model, GARAGE_CARS_COPY[locale]['car.' + id]];
})) test('the capture fixture films ' + car + ' with its own model and localized title', async ({ page, gameplayURL }) => {
  const loaded = page.waitForResponse(response =>
    new URL(response.url()).pathname.endsWith('/models/cars/' + model + '/' + model + '.glb'));
  await page.goto(fixture(gameplayURL) + '?' + new URLSearchParams({ car, lang: locale }));
  await page.getByRole('button', { name: 'Present reward' }).click();
  expect((await loaded).ok()).toBe(true);
  const hero = page.locator('[data-car-showcase="' + car + '"]');
  await expect(hero.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(hero.locator('[data-cinematic]')).toHaveAttribute('data-shot', 'hero', { timeout: ciTimeout(26000) });
});

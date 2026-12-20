// The paint premiere: a newly acquired paint plays on the equipped car through the one shared reveal, and the
// stage's temporary loadout never reaches the saved equipment, whether the film finishes, is skipped, fails or loses
// its WebGL context.
import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ keepAcquisitionOpen: true });
// Each case loads a GLB and compiles the car on software WebGL, then plays a 5.2 s film.
test.beforeEach(() => test.setTimeout(ciTimeout(90_000)));

const fixture = url => url + 'tests/fixtures/acquisition-paint-premiere.html';
const storage = page => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

async function open(page, gameplayURL, car) {
  if (car) await page.addInitScript(id => {
    localStorage.setItem('skyline-rush-stars', JSON.stringify({ coast: 3, neon: 3, canyon: 3, aurora: 3 }));
    localStorage.setItem('skyline-rush-car', JSON.stringify(id));
  }, car);
  await page.goto(fixture(gameplayURL));
  const before = await storage(page);
  await page.getByRole('button', { name: 'Present reward' }).click();
  return before;
}

test('a new paint premieres on the equipped car: flake, clearcoat, hero, then holds', async ({ page, gameplayURL }) => {
  await page.setViewportSize({ width: 1100, height: 740 });
  const model = page.waitForResponse(response => response.url().endsWith('/models/cars/roadster2/roadster2.glb'));
  const before = await open(page, gameplayURL);
  expect((await model).ok()).toBe(true);
  const dialog = page.locator('#acquisition-reveal');
  const hero = dialog.locator('[data-car-showcase="roadster"]');
  const stage = hero.locator('[data-cinematic]');
  await expect(hero.getByRole('heading', { name: 'Aurora' })).toBeVisible();
  await expect(stage).toHaveAttribute('data-cinematic', 'still', { timeout: ciTimeout(50000) });
  await expect(stage).toHaveAttribute('data-shot', 'hero');
  expect(await page.evaluate(() => window.revealShots)).toEqual(['flake', 'clearcoat', 'hero']);
  expect(await page.evaluate(() => window.revealCues.filter(name => name.startsWith('acquisition-car')))).toEqual([]);
  await expect(dialog.locator('.acquisition-accents')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Continue' })).toBeInViewport();
  expect(await storage(page)).toBe(before);
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(stage.locator('canvas')).toHaveCount(0);
  expect(await storage(page)).toBe(before);
});

test('skipping mid-premiere leaves the saved paint and car as they were', async ({ page, gameplayURL }) => {
  const before = await open(page, gameplayURL);
  const dialog = page.locator('#acquisition-reveal');
  await expect(dialog.locator('[data-cinematic]')).toHaveAttribute('data-cinematic', 'playing', { timeout: ciTimeout(40000) });
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(dialog.locator('canvas')).toHaveCount(0);
  expect(await storage(page)).toBe(before);
});

test('a lost WebGL context falls back to the paint card art', async ({ page, gameplayURL }) => {
  const before = await open(page, gameplayURL);
  const dialog = page.locator('#acquisition-reveal');
  const stage = dialog.locator('[data-cinematic]');
  await expect(stage).toHaveAttribute('data-cinematic', 'playing', { timeout: ciTimeout(20000) });
  await stage.locator('canvas').evaluate(canvas => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await expect(stage).toHaveAttribute('data-cinematic', 'static');
  await expect(dialog.locator('.acquisition-art')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Continue' })).toBeInViewport();
  expect(await storage(page)).toBe(before);
});

test('a failed model fetch falls back to the paint card art', async ({ page, gameplayURL }) => {
  await page.route('**/models/cars/roadster2/*.glb', route => route.fulfill({ status: 404 }));
  const before = await open(page, gameplayURL);
  const dialog = page.locator('#acquisition-reveal');
  await expect(dialog.locator('[data-cinematic]')).toHaveAttribute('data-cinematic', 'static', { timeout: ciTimeout(20000) });
  await expect(dialog.locator('.acquisition-art')).toBeVisible();
  expect(await storage(page)).toBe(before);
});

test('the premiere uses whichever car is equipped', async ({ page, gameplayURL }) => {
  const model = page.waitForResponse(response => /\/models\/cars\/riftfin-t2\/[^/]+\.glb$/.test(response.url()));
  const before = await open(page, gameplayURL, 'riftfin-t2');
  expect((await model).ok()).toBe(true);
  const hero = page.locator('[data-car-showcase="riftfin-t2"]');
  await expect(hero.locator('[data-cinematic]')).toHaveAttribute('data-cinematic', 'still', { timeout: ciTimeout(50000) });
  expect(await storage(page)).toBe(before);
});

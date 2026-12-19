import { expect } from '@playwright/test';
import { test, captureHooks, dressedAs } from './helpers/gameplay-browser.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { AVAILABLE_CARS as CARS } from '../src/car-catalog.ts';
import { AVAILABLE_PAINTS as PAINTS } from '../src/appearance.ts';
import { GARAGE_SKINS, SKIN_CATEGORIES } from '../src/garage-skin-catalog.ts';
import { WHEEL_RIMS } from '../src/wheel-rim-catalog.ts';
import { ciTimeout } from './helpers/ci.js';

test.use({ unlockedAccess: true, reducedMotion: 'reduce', hasTouch: true });

const garagePreferences = page => page.evaluate(() => Object.fromEntries(
  Object.entries(localStorage).filter(([key]) => /^skyline-rush-(?:car(?:-paints)?$|paint$|gt-trial|stars$|garage-skin-picks|wave3-demo)/.test(key)),
));

async function enterGarage(page, url, viewport) {
  await page.setViewportSize(viewport);
  await captureHooks(page);
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-tutorial-completed', '1');
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto(url);
  await expect(page.locator('#start-button')).toBeEnabled({ timeout: ciTimeout(20_000) });
  await page.locator('#garage-button').click();
  await expect(page.locator('#garage-screen')).toBeVisible();
}

test('unlocked phone garage equips all cars at zero stars and starts a race in the selected model', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90_000));
  await enterGarage(page, gameplayURL, { width: 390, height: 844 });
  const before = await garagePreferences(page);
  await openGarageSection(page, 'cars');
  await expect(page.locator('[data-car="solar-vortex-gt"], [data-paint="eclipse-yellow"]')).toHaveCount(0);
  for (const id of Object.keys(CARS)) {
    const car = page.locator(`[data-car="${id}"]`);
    await car.click();
    await expect(car).toHaveAttribute('aria-pressed', 'true');
    await expect(car).toHaveAttribute('data-car-preview', 'false');
  }
  await expect(page.locator('[data-car-trial]')).toHaveCount(0);
  expect(await garagePreferences(page)).toEqual(before);
  const selected = Object.values(CARS).at(-1).model;
  await page.locator('#garage-close').click();
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText(/^(COUNTDOWN|RACING)$/);
  await expect.poll(() => dressedAs(page), { timeout: ciTimeout(20_000) }).toBe(selected);
});

test('unlocked garage exposes all paints and effects and equips every category', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90_000));
  await enterGarage(page, gameplayURL, { width: 1000, height: 740 });
  const before = await garagePreferences(page);
  await openGarageSection(page, 'paints');
  for (const id of Object.keys(PAINTS)) {
    const paint = page.locator(`[data-paint="${id}"]`);
    await paint.click();
    if (await paint.getAttribute('data-state') !== 'equipped') await page.locator('#garage-equip').click();
    await expect(paint).toHaveAttribute('data-state', 'equipped');
  }

  await openGarageSection(page, 'effects');
  await expect(page.locator('#garage-vfx-catalog [data-skin]')).toHaveCount(GARAGE_SKINS.length);
  for (const category of SKIN_CATEGORIES) {
    const { id } = GARAGE_SKINS.find(skin => skin.category === category && !skin.default);
    await page.locator(`[data-skin="${id}"] .garage-skin-action`).click();
    await expect(page.locator('#garage-preview')).toHaveAttribute(`data-skin-equipped-${category}`, id);
  }
  expect(await garagePreferences(page)).toEqual(before);
});

test('unlocked Garage and Store apply every rim directly and keep picks for the race only in this page', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90_000));
  await enterGarage(page, gameplayURL, { width: 844, height: 390 });
  const before = await garagePreferences(page);
  const world = page.locator('#world');
  const garage = page.locator('[data-rim-panel="garage"]');
  await page.locator('#garage-studio-open').click();
  const apply = async (panel, id) => {
    const card = panel.locator(`[data-rim-style="${id}"]`);
    await expect(card).toHaveAttribute('aria-pressed', 'false');
    const equip = panel.locator(`[data-rim-apply="${id}"]`);
    await expect(equip).toBeVisible();
    await expect(panel.locator('[data-rim-review]')).toHaveCount(0);
    await expect(panel.locator('[data-rim-confirm]')).toHaveCount(0);
    await equip.click();
    await expect(card.locator('[data-state="equipped"]')).toBeVisible();
    await expect(equip).toHaveCount(0);
    await expect(world).toHaveAttribute('data-wheel-rim-studio', id);
  };
  await apply(garage, WHEEL_RIMS[0].id);
  const gt = page.locator('#garage-screen [data-car="crimson-gt"]');
  await gt.click();
  await expect(gt).toHaveAttribute('aria-pressed', 'true');
  await expect(garage.locator('[data-rim-current-state]')).toHaveText('Preview only');
  await expect(world).toHaveAttribute('data-wheel-rim-studio', WHEEL_RIMS[0].id);
  await page.locator('#garage-screen [data-car="roadster"]').click();
  await expect(garage.locator('[data-rim-current-state]')).toHaveText('Applied');

  await openGarageSection(page, 'store');
  const store = page.locator('[data-wave3-demo-store]');
  const balances = () => store.locator('[data-demo-balance] strong').allTextContents();
  const originalBalances = await balances();
  await page.locator('[data-rim-open-store]').click();
  const storeRims = page.locator('[data-rim-panel="store"]');
  await expect(storeRims.locator('[data-rim-style]')).toHaveCount(WHEEL_RIMS.length + 1);
  for (const { id } of WHEEL_RIMS.slice(1)) await apply(storeRims, id);
  const equipped = WHEEL_RIMS.at(-1).id;
  await page.screenshot({ path: test.info().outputPath('unlocked-store-rims.png') });
  expect(await balances()).toEqual(originalBalances);
  expect(await garagePreferences(page)).toEqual(before);

  await page.locator('#garage-close').click();
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
  await expect(world).toHaveAttribute('data-wheel-rim-home', equipped);
  await page.screenshot({ path: test.info().outputPath('unlocked-rim-race.png') });
  await page.reload();
  await expect(page.locator('#start-button')).toBeEnabled({ timeout: ciTimeout(20_000) });
  await expect(world).toHaveAttribute('data-wheel-rim-home', 'factory');
  expect(await garagePreferences(page)).toEqual(before);
});

test('unlocked Store equips each type of cosmetic directly without a balance or inventory change', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90_000));
  await enterGarage(page, gameplayURL, { width: 844, height: 390 });
  await openGarageSection(page, 'store');
  const store = page.locator('[data-wave3-demo-store]');
  const balances = () => store.locator('[data-demo-balance] strong').allTextContents();
  const before = await garagePreferences(page);
  const originalBalances = await balances();
  await expect(store.locator('[data-demo-id]')).toHaveCount(GARAGE_SKINS.filter(skin => !skin.default).length);
  for (const category of SKIN_CATEGORIES) {
    const { id } = GARAGE_SKINS.findLast(skin => skin.category === category && !skin.default);
    await store.locator(`[data-demo-id="${id}"]`).click();
    await store.getByRole('button', { name: 'Equip for testing' }).click();
    await expect(page.locator('#garage-preview')).toHaveAttribute(`data-skin-equipped-${category}`, id);
  }
  expect(await balances()).toEqual(originalBalances);
  expect(await garagePreferences(page)).toEqual(before);
});

test('Store preview actions distinguish equipped, inspect and collection without resizing', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90_000));
  await enterGarage(page, gameplayURL, { width: 844, height: 390 });
  await openGarageSection(page, 'store');
  const detail = page.getByRole('region', { name: 'Cosmetic preview' });
  const equip = detail.locator('[data-garage-playtest-equip]');
  const inspect = detail.getByRole('button', { name: 'Inspect preview' });
  const collection = detail.getByRole('button', { name: 'Demo Collection' });
  const bounds = () => equip.evaluate(el => [el.offsetWidth, el.offsetHeight]);
  const before = await bounds();
  if (await equip.isEnabled()) await equip.click();
  await expect(equip).toHaveText('Equipped');
  await expect(equip).toBeDisabled();
  await expect(equip).toHaveAttribute('data-shop-action-tone', 'equipped', { timeout: ciTimeout(4000) });
  expect(await bounds()).toEqual(before);
  for (const [button, tone] of [[inspect, 'inspect'], [collection, 'collection']]) {
    await expect(button).toHaveAttribute('data-shop-action-tone', tone);
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  const edges = await Promise.all([equip, inspect, collection].map(button =>
    button.evaluate(el => getComputedStyle(el).borderTopColor)));
  expect(new Set(edges).size).toBe(3);
  await page.screenshot({ path: test.info().outputPath('store-preview-actions.png') });
});

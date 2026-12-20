import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { gotoHome, openGarage } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const cars = [['roadster', 'Stratosway R2'], ['riftfin-t2', 'Riftfin T2']];
const picker = '#garage-screen';
const riftfinUnlock = { coast: 3, neon: 3, canyon: 3, aurora: 3 };
const seedRiftfinUnlock = page => page.addInitScript(stars => {
  localStorage.setItem('skyline-rush-stars', JSON.stringify(stars));
}, riftfinUnlock);
test('available Garage premieres are opt in, repeatable, and never grant or equip a car', async ({ page, gameplayURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedRiftfinUnlock(page);
  await gotoHome(page, gameplayURL + '?raced=coast');
  await openGarage(page);
  const garage = page.locator(picker);
  const dialog = page.getByRole('dialog', { name: 'Vehicle premiere' });
  const saved = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) =>
    /^skyline-rush-(car($|-)|stars$|wave3-demo)/.test(key))));
  const before = await saved();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#acquisition-reveal')).not.toHaveJSProperty('open', true);
  await expect(garage.getByRole('button', { name: /^Watch premiere:/ })).toHaveCount(2);
  for (const [id, name] of [...cars, cars[0]]) {
    const trigger = garage.getByRole('button', { name: `Watch premiere: ${name}` });
    await trigger.click();
    await expect(dialog.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(dialog.locator('[data-car-showcase]')).toHaveAttribute('data-car-showcase', id);
    await expect(dialog.locator('canvas')).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport();
    if (id === 'riftfin-t2') await page.goBack();
    else await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(garage).toBeVisible();
    await expect(garage.locator('[data-car="roadster"]')).toHaveAttribute('data-car-equipped', 'true');
  }
  expect(await saved()).toEqual(before);
});

test('the Roadster and unlocked Riftfin play the same live 3D stage on demand and release it on close', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90_000));
  await page.setViewportSize({ width: 844, height: 390 });
  await seedRiftfinUnlock(page);
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true })));
  await gotoHome(page, gameplayURL + '?raced=coast');
  await openGarage(page);
  const garage = page.locator(picker);
  const dialog = page.getByRole('dialog', { name: 'Vehicle premiere' });
  const stage = dialog.locator('[data-cinematic]');
  await expect(dialog).toBeHidden();
  for (const [, name] of cars) {
    await garage.getByRole('button', { name: `Watch premiere: ${name}` }).click();
    await expect(stage).toHaveAttribute('data-shot', 'hero', { timeout: ciTimeout(30_000) });
    await expect(stage).toHaveAttribute('data-cinematic', 'still');
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport();
    if (process.env.STARTER_PREMIERE_SHOTS)
      await page.screenshot({ path: `${process.env.STARTER_PREMIERE_SHOTS}/${name}.png` });
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(stage.locator('canvas')).toHaveCount(0);
    await expect(dialog).toBeHidden();
  }
});

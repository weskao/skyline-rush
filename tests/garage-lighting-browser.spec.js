import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { selectLocale } from './helpers/locale-browser.js';
import { chooseGarageAngle } from './helpers/garage-angle.js';
import { openGarage } from './helpers/test.js';
import { openViewOptions } from './helpers/garage-browser.js';

// The race car reflects its own softened map, and the Garage sun/moon toggle dims only the Garage/Studio preview.
const lightingState = page => page.evaluate(() => {
  const { player, composer } = window.gameScene;
  const lit = [];
  player.traverse(object => { for (const m of [].concat(object.material ?? [])) if (m.isMeshStandardMaterial) lit.push(m); });
  const gain = composer.passes.find(pass => pass.uniforms?.gain)?.uniforms.gain.value;
  return { gain, ownEnv: lit.every(m => m.envMap), intensities: [...new Set(lit.map(m => m.envMapIntensity))] };
});

for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`Garage sun/moon lighting dims Home and Studio, never the race ${size.width}x${size.height}`, async ({ gameplayPage: page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize(size);
    await expect.poll(() => page.evaluate(() => !!window.gameScene)).toBe(true);
    const race = await lightingState(page);
    expect(race.ownEnv).toBe(true);
    expect(race.intensities).toHaveLength(1);
    expect(race.gain).toBe(1);

    await openGarage(page);
    const toggle = page.locator('#garage-lighting');
    await expect(toggle).toBeInViewport();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    const box = await toggle.boundingBox();
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await lightingState(page)).gain).toBeLessThan(1);
    await page.locator('#garage-studio-open').click();
    await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'studio');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await lightingState(page)).gain).toBeLessThan(1);
    await openViewOptions(page);
    await toggle.click();
    await expect.poll(async () => (await lightingState(page)).gain).toBe(1);
    await toggle.click();
    await page.locator('#garage-close').click();
    await expect.poll(async () => (await lightingState(page)).gain).toBe(1);
    expect(errors).toEqual([]);
  });
}

test('R2 in Garage and Inspect switches the actual covers with the sun/moon control', async ({ gameplayPage: page }) => {
  const shots = process.env.NIGHT_CAR_SHOTS;
  if (shots) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await selectLocale(page, 'zh-TW');
  }
  const state = () => page.evaluate(() => {
    const scene = window.gameScene.composer.passes[0].scene;
    return ['r2_cover', 'r2_optics', 'r2_led'].map(name => scene.getObjectByName(name)?.visible);
  });
  await openGarage(page);
  const toggle = page.locator('#garage-lighting');
  await expect.poll(state).toEqual([true, false, false]);
  await toggle.click();
  await expect.poll(state).toEqual([false, true, true]);
  await page.locator('#garage-studio-open').click();
  await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'studio');
  await chooseGarageAngle(page, 'front');
  await expect.poll(state).toEqual([false, true, true]);
  if (shots) {
    await page.locator('#garage-effects-toggle[aria-pressed="true"]').click();
    for (let i = 0; i < 3; i++) await page.locator('#garage-zoom-in').click();
    await page.mouse.move(0, 0);
    await page.screenshot({ path: shots + '/studio-open.png' });
  }
  await openViewOptions(page);
  await toggle.click();
  await expect.poll(state).toEqual([true, false, false]);
  if (shots) {
    await page.locator('#garage-view-options-toggle').click();
    await page.mouse.move(0, 0);
    await page.screenshot({ path: shots + '/studio-closed.png' });
  }
});

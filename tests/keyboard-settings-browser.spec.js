import { openSettingsSection, toggleSettingsSection } from './helpers/settings-browser.js';
import { captureHooks, test, widenModelDeadline } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { seedAllCars } from './helpers/gt-progress.js';
import { expect, gotoHome } from './helpers/test.js';

const KEYBOARD_ONLY = ['.keymap-field', '#keymap-status', '#keymap-reset'];
const openControls = async page => {
  await page.goto('/');
  await page.waitForTimeout(700);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await toggleSettingsSection(page, 'driving');
  await expect(page.locator('#layout-edit')).toBeVisible();
};

test('desktop shows keyboard remapping in Controls', async ({ page }) => {
  await openControls(page);
  for (const selector of KEYBOARD_ONLY) await expect(page.locator(selector)).toBeVisible();
  await expect(page.locator('[data-rebind="roof"]')).toHaveAccessibleName('Convertible roof O');
  await expect(page.locator('.intro-controls [data-keys="roof"]')).toBeHidden();
});

test('desktop roof shortcut follows Settings in Home, the guide and the race', async ({ page, gameplayURL }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await seedAllCars(page);
  await captureHooks(page);
  await widenModelDeadline(page, true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-car', JSON.stringify('solar-vortex-gt'));
    localStorage.setItem('skyline-rush-locale', 'zh-TW');
  });
  const roof = page.locator('#race-roof');
  const hint = page.locator('.intro-controls [data-keys="roof"]');
  const rebind = page.locator('[data-rebind="roof"]');
  const roofY = () => page.evaluate(() => window.gameScene.player.getObjectByName('solar_roof')?.position.y);
  const loadHome = async () => {
    await gotoHome(page, gameplayURL);
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await expect(roof).toBeVisible({ timeout: ciTimeout(30_000) });
  };

  await loadHome();
  await expect(hint).toBeVisible();
  await expect(hint).toHaveText('O');
  await expect(hint.locator('..')).toContainText('開／關車篷');
  await page.keyboard.press('KeyO');
  await expect(roof).toHaveAttribute('aria-pressed', 'true');

  await openSettingsSection(page, 'driving');
  await expect(page.locator('#settings-roof')).toHaveAttribute('aria-pressed', 'true');
  await expect(rebind).toContainText('O');
  await rebind.click();
  await page.keyboard.press('KeyR');
  await expect(rebind).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('KeyH');
  await expect(rebind.locator('b')).toHaveText('H');
  await page.screenshot({ path: info.outputPath('roof-key-settings.png') });
  await page.locator('#guide-open').click();
  await expect(page.locator('#guide-screen [data-keys="roof"]')).toHaveText('H');
  await page.locator('#guide-practice').click();
  await expect(page.locator('#tutorial-coach')).toHaveAttribute('data-step', 'throttle');
  await expect(roof).toBeVisible({ timeout: ciTimeout(30_000) });
  await page.keyboard.press('KeyH');
  await expect(roof).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(roofY).toBeGreaterThan(.9);

  await loadHome();
  await expect(hint).toHaveText('H');
  await page.screenshot({ path: info.outputPath('roof-key-home.png') });
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
  await expect(roof).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('KeyO');
  await expect(roof).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('KeyH');
  await expect(roof).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(roofY).toBeLessThan(.9);
  await page.keyboard.press('KeyH');
  await expect(roof).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(roofY).toBeGreaterThan(.9);
});

test.describe('touch device', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('hides keyboard remapping until a physical key is pressed, then remembers the keyboard', async ({ page }) => {
    await openControls(page);
    for (const selector of KEYBOARD_ONLY) await expect(page.locator(selector)).toBeHidden();
    // A Bluetooth keyboard on a phone or tablet: its first real key reveals the remapping.
    await page.keyboard.press('Shift');
    for (const selector of KEYBOARD_ONLY) await expect(page.locator(selector)).toBeVisible();
    await page.locator('[data-rebind="fly"]').click();
    await page.keyboard.press('KeyF');
    await expect(page.locator('[data-rebind="fly"]')).toContainText('F');
    await page.reload();
    await page.waitForTimeout(700);
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await toggleSettingsSection(page, 'driving');
    for (const selector of KEYBOARD_ONLY) await expect(page.locator(selector)).toBeVisible();
  });
});

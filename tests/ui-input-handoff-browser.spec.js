import { test, expect, gotoHome } from './helpers/test.js';
import { openSettingsSection } from './helpers/settings-browser.js';
import { clickLobbyOption } from './helpers/home-lobby.js';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ page }) => {
  await page.addLocatorHandler(page.locator('#music-prompt'), () => page.locator('#music-no').click());
  await gotoHome(page);
});

test('native keyboard holds do not activate the next layer', async ({ page }) => {
  await test.step('holding Enter after focus moves to Settings Close does not close it', async () => {
    const gear = page.locator('#settings-button'), close = page.locator('#settings-close');
    await gear.focus();
    await page.keyboard.down('Enter');
    await expect(close).toBeFocused();
    await page.keyboard.down('Enter'); // same physical key, repeat:true; no intervening keyup
    await expect(close).toBeFocused();
    await page.keyboard.up('Enter');
    await page.keyboard.press('Enter');
    await expect(gear).toBeFocused();
  });

  await test.step('holding Enter while closing Settings does not reopen it on restored focus', async () => {
    const gear = page.locator('#settings-button'), close = page.locator('#settings-close');
    await gear.focus();
    await page.keyboard.press('Enter');
    await expect(close).toBeFocused();
    await page.keyboard.down('Enter');
    await expect(gear).toBeFocused();
    await page.keyboard.down('Enter');
    await expect(gear).toBeFocused();
    await page.keyboard.up('Enter');
    await page.keyboard.press('Enter');
    await expect(close).toBeFocused();
  });

  for (const [name, show, active, attribute] of [
    ['language list', async page => {
      await openSettingsSection(page, 'language');
      await page.locator('#locale-select + .custom-select button').click();
    }, '#locale-select + .custom-select button', 'aria-expanded'],
    ['keyboard rebind', async page => {
      await openSettingsSection(page, 'driving');
      await page.locator('[data-rebind="fly"]').click();
    }, '[data-rebind="fly"]', 'aria-pressed'],
  ]) {
    await test.step(`holding Escape dismisses only the Settings ${name}`, async () => {
      const dialog = page.locator('#settings-panel');
      const target = page.locator(active);
      await show(page);
      await expect(target).toHaveAttribute(attribute, 'true');
      await page.keyboard.down('Escape');
      await expect(target).toHaveAttribute(attribute, 'false');
      await page.keyboard.down('Escape');
      await page.keyboard.up('Escape');
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });
  }

  await test.step('holding Enter in one language combobox does not commit or toggle its open list', async () => {
    await openSettingsSection(page, 'language');
    const combo = page.locator('#locale-select + .custom-select button');
    await combo.focus();
    await page.keyboard.down('Enter');
    await expect(combo).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.down('Enter');
    await expect(combo).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.up('Enter');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(combo).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
  });
});

test('ordinary typing and held Enter remain available in the Event Lab textarea', async ({ page }) => {
  await clickLobbyOption(page, 'button[data-race-mode="eventlab"]');
  const dialog = page.locator('#event-lab-dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('.lab-share summary').click();
  const text = dialog.locator('#lab-json');
  await text.focus();
  await page.keyboard.type('ab');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await page.keyboard.type('cd');
  await expect(text).toHaveValue('ab\n\ncd');
  await expect(dialog).toBeVisible();
});

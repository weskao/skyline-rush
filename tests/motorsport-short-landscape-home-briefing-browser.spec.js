import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { clickLobbyOption } from './helpers/home-lobby.js';

test.use({ viewport: { width: 743, height: 340 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', locale: 'zh-TW' });

test('short landscape separates the passive mode briefing from the Daily card', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(85_000));
  await waitForHome(page);
  await page.evaluate(() => document.fonts.ready);
  const preview = page.locator('#home-mode-preview');
  const daily = page.locator('#daily-card');
  await expect(preview).toBeInViewport({ ratio: 1 });
  await expect(daily).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => {
    const [mode, challenge] = await Promise.all([preview.boundingBox(), daily.boundingBox()]);
    return challenge.y - mode.y - mode.height;
  }, { timeout: ciTimeout(3_000), message: 'The passive mode briefing must not obscure Daily' }).toBeGreaterThanOrEqual(6);
  await expect(page.locator('#home-mode-preview-title')).not.toBeEmpty();
  await page.locator('#daily-card-open').tap();
  await expect(page.locator('#history-panel-daily')).toBeVisible();
  await page.locator('#history-close').tap();
  await expect(page.locator('#history-screen')).toBeHidden();
  await expect(page.locator('#start-button')).toBeEnabled();
  await page.screenshot({ path: info.outputPath('landscape-home-briefing.png'), scale: 'css' });
});


test('the in-app height keeps Custom rules and Daily reachable with a title-only mode badge', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await waitForHome(page);
  await page.evaluate(() => document.fonts.ready);
  await clickLobbyOption(page, 'button[data-race-mode="custom"]', 'tap');
  const preview = page.locator('#home-mode-preview');
  await expect(preview).toHaveAttribute('data-mode', 'custom');
  const toggle = page.locator('#lobby-modes-toggle');
  if (await toggle.getAttribute('aria-expanded') === 'true') await toggle.tap();
  const settings = page.locator('#race-mode-rules > summary');
  await settings.tap();
  await page.locator('[data-race-preset="noitems"]').tap();
  await expect.poll(() => page.evaluate(() => window.gameplay.race.config.items)).toBe(false);
  await settings.tap();
  await page.setViewportSize({ width: 756, height: 265 });
  const daily = page.locator('#daily-card');
  const rules = page.locator('#mode-rules-summary');
  await expect(rules).toBeVisible();
  await expect(rules).toContainText('關閉 NITRO 補給');
  await expect(page.locator('#home-mode-preview-title')).toBeVisible();
  await expect(page.locator('#home-mode-preview-description')).not.toBeEmpty();
  await expect.poll(async () => {
    const [badge, challenge] = await Promise.all([preview.boundingBox(), daily.boundingBox()]);
    return challenge.y - badge.y - badge.height;
  }, { timeout: ciTimeout(3_000), message: 'The in-app mode badge must clear Daily' }).toBeGreaterThanOrEqual(6);
  await expect(page.locator('#daily-card-start')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#start-button')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('in-app-home-custom.png'), scale: 'css' });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(preview.locator('.home-mode-preview__stage')).toBeVisible();
  await expect(page.locator('#home-mode-preview-rules')).toContainText('關閉 NITRO 補給');
});

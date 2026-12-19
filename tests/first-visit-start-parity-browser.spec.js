import { clickLobbyOption } from './helpers/home-lobby.js';
import { test, expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

async function chooseNeonTimeAttack(page) {
  await clickLobbyOption(page, '[data-track="neon"]');
  await clickLobbyOption(page, 'button[data-race-mode="time"]');
}

test.use({ guideSeen: false });

const startPaint = button => button.evaluate(node => ({
  face: getComputedStyle(node, '::after').backgroundImage,
  outline: getComputedStyle(node, '::before').clipPath,
}));
async function expectRaceLaunch(button, label) {
  await expect(button).toHaveCount(1);
  await expect(button).toHaveClass(/\bprimary-button\b/);
  await expect(button).toHaveAccessibleName(label);
  await expect(button.locator(':scope > [data-i18n="start.race"]')).toHaveText(label);
  const chevron = button.locator(':scope > .race-launch-chevron');
  await expect(chevron).toBeVisible();
  await expect(chevron).toHaveAttribute('aria-hidden', 'true');
  await expect(chevron.locator('path')).toHaveAttribute('d', 'm4 4 7 8-7 8m8-16 7 8-7 8');
}

for (const [width, height, touch, locale] of [[1440, 900, false, 'en-US'], [320, 568, true, 'zh-TW'], [844, 390, true, 'en-US'], [820, 1180, true, 'zh-TW']]) {
  test.describe(`fresh visitor game start ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale });
    test('first Start offers a choice and directly races the selected mode and track', async ({ page }, testInfo) => {
      await page.addInitScript(() => localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]'));
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await chooseNeonTimeAttack(page);
      const label = locale === 'zh-TW' ? '開始比賽' : 'Start race';
      const start = page.locator('#start-button');
      await expectRaceLaunch(start, label);
      await expect(start).toHaveAttribute('aria-describedby', 'track-note');
      const paint = await startPaint(start);
      expect(paint.outline).toMatch(/^polygon/);
      await start.click();
      const guide = page.locator('#guide-screen');
      await expect(guide).toBeVisible();
      await expect(page.locator('#tutorial-coach')).toBeHidden();
      const firstScreen = guide.locator('#guide-quick');
      await expect(firstScreen).toBeInViewport({ ratio: 1 });
      await expect(firstScreen.locator('li')).toHaveCount(4);
      await expect(guide.locator('.guide-manual')).toBeHidden();
      await expect(guide.locator('#guide-practice')).not.toHaveClass(/race-launch-button/);
      const direct = guide.locator('#guide-start-race');
      await expectRaceLaunch(direct, label);
      await expect(direct).toBeInViewport({ ratio: 1 });
      expect(await startPaint(direct)).toEqual(paint);
      const { width: actionWidth, height: actionHeight } = await direct.boundingBox();
      expect(actionWidth).toBeGreaterThanOrEqual(44);
      expect(actionHeight).toBeGreaterThanOrEqual(44);
      await page.screenshot({ path: testInfo.outputPath('first-start.png'), scale: 'css' });
      await direct.click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(12000) });
      await expect(page.locator('body')).toHaveAttribute('data-race-mode', 'time');
      await expect(page.locator('#race-route-map')).toHaveAttribute('data-theme', 'neon');
      await expect(page.locator('#tutorial-coach')).toBeHidden();
      expect(await page.evaluate(() => localStorage.getItem('skyline-rush-guide-seen'))).toBe('1');
    });
  });
}

test('closing the first choice and returning from practice keep the selected race ready', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]'));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await chooseNeonTimeAttack(page);
  await page.locator('#start-button').click();
  await expect(page.locator('#guide-screen')).toBeVisible(); // the asset update check precedes opening the first-start choice
  await page.keyboard.press('Escape');
  await expect(page.locator('#guide-screen')).toBeHidden();
  await expect(page.locator('#start-button')).toBeFocused();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
  expect(await page.evaluate(() => localStorage.getItem('skyline-rush-guide-seen'))).toBeNull();
  await page.locator('#start-button').click();
  await page.locator('#guide-practice').click();
  await expect(page.locator('#tutorial-coach')).toHaveAttribute('data-step', 'throttle');
  await page.locator('.brand').click();
  await page.locator('#leave-home').click();
  await expect(page.locator('#tutorial-coach')).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
  await expect(page.locator('[data-track="neon"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('button[data-race-mode="time"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(12000) });
});

test.describe('returning player with a legacy record', () => {
  test.use({ startupSeen: false, cinematicSeen: false });

  for (const [record, key] of [
    ['old guide', 'skyline-rush-guide-seen'],
    ['completed practice', 'skyline-rush-tutorial-completed'],
  ]) {
    test(`${record} bypasses the first-start choice after dismissing the new opening`, async ({ page }) => {
      await page.addInitScript(key => localStorage.setItem(key, '1'), key);
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.locator('#startup-enter').click();
      const opening = page.locator('#cinematic-opening');
      const start = page.locator('#start-button');
      await opening.getByRole('button', { name: 'Skip opening', exact: true }).click();
      await expect(opening).toBeHidden();
      await expect(start).toBeFocused();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
      await start.click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
      await expect(page.locator('#guide-screen')).toBeHidden();
      await expect(page.locator('#tutorial-coach')).toBeHidden();
    });
  }
});

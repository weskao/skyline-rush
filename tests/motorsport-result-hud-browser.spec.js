import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { selectLocale } from './helpers/locale-browser.js';
import { waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { timeString } from '../src/time-format.ts';

for (const [width, height, hasTouch, locale] of [
  [1440, 900, false, 'en'], [844, 390, true, 'zh-TW'], [320, 568, true, 'zh-TW'], [390, 844, true, 'zh-TW'],
]) {
  test.describe(`result HUD ${width}x${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, hasTouch, isMobile: hasTouch, reducedMotion: 'reduce' });
    test('keeps live telemetry out of ordinary Results but restores it after Retry', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(65_000));
      await selectLocale(page, locale);
      await waitForWorldFrame(page);
      await page.locator('#start-button').click();
      const telemetry = page.locator('footer.telemetry');
      await expect(telemetry.locator('.speedometer')).toBeVisible();
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await page.evaluate(() => {
        const { race } = window.gameplay;
        race.elapsed = 83.16;
        for (const rival of race.rivals) rival.finishTime = 1;
        Object.assign(race.player, { distance: race.length - 1, speed: 62.5 });
      });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished');
      await expect(page.locator('#result-stats')).toBeVisible();
      const position = page.locator('#result-stats > div:first-child strong');
      const finishTime = page.locator('#result-stats > div:nth-child(2) strong');
      const bestTime = page.locator('#result-stats > div:nth-child(3) strong');
      await expect(position).toHaveText('8 / 8');
      await expect(position).toHaveCSS('color', 'rgb(212, 247, 255)');
      await expect(finishTime).toHaveText(timeString(await page.evaluate(() => window.gameplay.race.result.time)));
      await expect(finishTime).toHaveCSS('color', 'rgb(245, 250, 255)');
      await expect(bestTime).toHaveCSS('color', 'rgb(194, 208, 223)');
      for (const metric of [position, finishTime, bestTime]) {
        await expect(metric).toBeInViewport({ ratio: 1 });
        const fits = await metric.evaluate(node => {
          const range = document.createRange();
          range.selectNodeContents(node);
          const ink = range.getBoundingClientRect();
          const cell = node.parentElement.getBoundingClientRect();
          return ink.left >= cell.left - 1 && ink.right <= cell.right + 1;
        });
        expect(fits, 'the live stat stays within its own cell').toBe(true);
      }
      const labelInsets = await page.locator('#result-stats > div').evaluateAll(cards => cards.map(card => {
        const label = card.querySelector('span');
        return label.getBoundingClientRect().top - card.getBoundingClientRect().top;
      }));
      expect(labelInsets).toHaveLength(3);
      for (const inset of labelInsets) expect(inset).toBeGreaterThanOrEqual(height <= 500 ? 3 : 4);
      await expect(page.locator('#overlay-title')).not.toHaveAttribute('data-outcome', 'victory');
      await expect(page.locator('#result-stats .result-trophy-art')).toHaveCount(0);
      if (process.env.OVERLAY_CLEARANCE_SHOTS) await page.screenshot({
        path: info.outputPath('ordinary-result-metrics.png'), animations: 'disabled', scale: 'css',
      });
      await expect(telemetry).toBeHidden();
      await expect(page.locator('#race-route-map')).toBeVisible();
      await page.locator('#again-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
      await expect(telemetry.locator('.speedometer')).toBeVisible();
    });
  });
}

test.describe('next race action in phone portrait', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]'));
  });
  test('fits the English track label and starts that track', async ({ gameplayPage: page }, info) => {
    test.setTimeout(ciTimeout(65_000));
    await selectLocale(page, 'en');
    await waitForWorldFrame(page);
    await page.locator('#start-button').tap();
    await page.evaluate(() => { window.gameplay.race.countdown = .01; });
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    await page.evaluate(() => {
      const { race } = window.gameplay;
      race.elapsed = 83.16;
      for (const rival of race.rivals) rival.finishTime = 1;
      Object.assign(race.player, { distance: race.length - 1, speed: 62.5 });
    });
    const next = page.locator('#next-button');
    await expect(next).toBeVisible();
    await expect(next).toHaveAttribute('data-next', 'neon');
    await expect(next).toContainText('Neon Downtown');
    await page.evaluate(() => document.fonts.ready);
    const textBounds = () => next.evaluate(button => {
      const label = button.firstElementChild;
      const line = parseFloat(getComputedStyle(label).lineHeight);
      const buttonRect = button.getBoundingClientRect();
      const icon = button.lastElementChild.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(label);
      const text = range.getBoundingClientRect();
      return {
        oneLine: text.height <= line + 2,
        verticalInset: Math.min(text.top - buttonRect.top, buttonRect.bottom - text.bottom),
        horizontalInset: text.left - buttonRect.left,
        iconGap: icon.left - text.right,
        iconWidth: icon.width,
      };
    });
    const normal = await textBounds();
    expect(normal.oneLine, JSON.stringify(normal)).toBe(true);
    expect(normal.verticalInset).toBeGreaterThanOrEqual(6);
    expect(normal.horizontalInset).toBeGreaterThanOrEqual(10);
    expect(normal.iconGap).toBeGreaterThanOrEqual(6);
    expect(normal.iconWidth).toBeCloseTo(24, 0);
    if (process.env.OVERLAY_CLEARANCE_SHOTS) {
      await next.screenshot({ path: info.outputPath('next-track-action.png'), animations: 'disabled', scale: 'css' });
    }
    await page.setViewportSize({ width: 320, height: 568 });
    const cover = await textBounds();
    expect(cover.verticalInset).toBeGreaterThanOrEqual(6);
    expect(cover.horizontalInset).toBeGreaterThanOrEqual(10);
    expect(cover.iconGap).toBeGreaterThanOrEqual(6);
    await next.tap();
    await expect.poll(() => page.evaluate(() => window.gameplay.race.trackId)).toBe('neon');
    await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
  });
});


test.describe('Neon finish recovery placement', () => {
  test.use({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]'));
  });

  test('shows a third-place finish and bronze instead of a victory after a zero-travel finish frame', async ({ gameplayPage: page }, info) => {
    test.setTimeout(ciTimeout(65_000));
    await selectLocale(page, 'zh-TW');
    await clickLobbyOption(page, '[data-track="neon"]');
    await waitForWorldFrame(page);
    await page.locator('#start-button').click();
    await page.evaluate(() => { window.gameplay.race.countdown = .01; });
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    await page.evaluate(async () => {
      const { requestRaceReset } = await import('/src/game.js');
      const { race } = window.gameplay;
      race.elapsed = 125.39;
      race.player.distance = race.length;
      for (const [index, time] of [121, 124].entries()) {
        Object.assign(race.rivals[index], { distance: race.length + 5, finishTime: time, speed: 0 });
      }
      if (!requestRaceReset(race)) throw new Error('Expected recovery at the finish boundary');
    });
    await expect(page.locator('#result-stats > div:first-child strong')).toHaveText('3 / 8');
    await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', 'complete');
    await expect(page.locator('#result-stats')).toContainText('銅牌');
    await expect(page.locator('#result-stats .result-trophy-art')).toHaveAttribute('src', /trophy-bronze@3x/);
    const finishTime = await page.evaluate(() => window.gameplay.race.result.time);
    expect(Number.isFinite(finishTime)).toBe(true);
    await expect(page.locator('#result-stats > div:nth-child(2) strong')).toHaveText(timeString(finishTime));
    if (process.env.OVERLAY_CLEARANCE_SHOTS) await page.screenshot({
      path: info.outputPath('neon-third-place.png'), animations: 'disabled', scale: 'css',
    });
  });
});

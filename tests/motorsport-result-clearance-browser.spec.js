import { writeFileSync } from 'node:fs';
import { test } from './helpers/gameplay-browser.js';
import { expect, settled, waitForWorldFrame } from './helpers/test.js';
import { selectLocale } from './helpers/locale-browser.js';
import { ciTimeout } from './helpers/ci.js';

for (const viewport of [{ width: 391, height: 776 }, { width: 778, height: 390 }, { width: 320, height: 568 }]) {
  test.describe(`result clearance ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('keeps the full course preview, reward and actions from covering one another', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(55_000));
      await selectLocale(page, 'zh-TW');
      await waitForWorldFrame(page);
      await page.locator('#start-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown');
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await page.evaluate(() => {
        const race = window.gameplay.race;
        race.elapsed = 52;
        Object.assign(race.player, { distance: race.length - 10, speed: 60 });
      });
      await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', 'victory');
      await settled(page.locator('#race-overlay .overlay-content'));
      await expect(page.locator('.wave3-demo-results--earned')).toBeVisible();
      await expect(page.locator('.mode-indicator')).toBeHidden();
      const geometry = () => page.evaluate(() => {
        const box = (selector) => document.querySelector(selector).getBoundingClientRect();
        const map = box('#race-route-map');
        const overlay = box('#race-overlay');
        const content = box('#race-overlay .overlay-content');
        const actions = box('#race-overlay .overlay-buttons');
        const reward = box('.wave3-demo-results--earned');
        const reader = document.querySelector('#result-reader:not([hidden])')?.getBoundingClientRect();
        const toolbar = box('.topbar .toolbar');
        const toolsHittable = [...document.querySelectorAll('.topbar .toolbar button')].every(button => {
          const r = button.getBoundingClientRect();
          return button.disabled || !r.width || !r.height || button.contains(
            document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        });
        return {
          fullStage: overlay.left === 0 && overlay.top === 0 &&
            overlay.right === innerWidth && overlay.bottom === innerHeight,
          mapClear: map.width > 0 && map.height > 0 && map.bottom <= content.top - 2 &&
            Number(getComputedStyle(document.querySelector('#race-info')).zIndex) >
            Number(getComputedStyle(document.querySelector('#race-overlay')).zIndex),
          toolbarClear: toolbar.right <= map.left - 4 && toolsHittable,
          rewardClear: (reader ? Math.min(reader.bottom, reward.bottom) : reward.bottom) <= actions.top - 4,
          widthFits: document.querySelector('#race-overlay').scrollWidth <= overlay.width + 1,
        };
      });
      if (process.env.OVERLAY_CLEARANCE_SHOTS) {
        const bounds = await page.evaluate(() => Object.fromEntries([
          '#race-overlay', '.overlay-content', '.overlay-summary', '.overlay-actions', '#overlay-title',
          '#result-stats', '#again-button', '#choose-track', '#race-route-map', '#result-reader',
        ].map(selector => {
          const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
          return [selector, [x, y, width, height].map(value => Math.round(value * 10) / 10)];
        })));
        writeFileSync(info.outputPath('results-bounds.json'), JSON.stringify(bounds, null, 2));
        await page.screenshot({ path: info.outputPath('results-clearance.png'), animations: 'disabled', scale: 'css' });
      }
      await expect.poll(geometry, { timeout: ciTimeout(3000) }).toEqual({
        fullStage: true, mapClear: true, toolbarClear: true, rewardClear: true, widthFits: true,
      });
      const primary = page.locator('#race-overlay [data-primary-action]');
      const dock = page.locator('#race-overlay .overlay-buttons');
      await primary.tap({ trial: true });
      if (viewport.height > viewport.width) {
        const reader = page.locator('#result-reader');
        const before = await dock.boundingBox();
        await reader.focus();
        await page.keyboard.press('ArrowDown');
        await expect.poll(() => reader.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
        const receiptDisclosure = page.locator('.wave3-demo-results__toggle');
        if (await receiptDisclosure.isVisible()) {
          await receiptDisclosure.tap();
          await expect(receiptDisclosure).toHaveAttribute('aria-expanded', 'true');
          await reader.focus();
        }
        await reader.press('End');
        await expect.poll(() => reader.evaluate(node => node.scrollHeight - node.scrollTop - node.clientHeight)).toBeLessThanOrEqual(1);
        await expect(page.locator('.wave3-demo-results__disclaimer')).toBeInViewport({ ratio: 1 });
        const login = page.locator('#result-cloud-login');
        await login.tap({ trial: true });
        expect(await dock.boundingBox()).toEqual(before);
        // Reading order is unchanged when focus crosses to the separate action area.
        await primary.focus();
        await page.keyboard.press('Shift+Tab');
        await expect(login).toBeFocused();
        if (viewport.width === 391) {
          await page.setViewportSize({ width: 778, height: 390 });
          await expect(reader).toBeHidden();
          await expect(login).toBeFocused();
          await expect(page.locator('.overlay-actions #result-cloud')).toBeVisible();
          await page.setViewportSize(viewport);
          await expect(reader).toBeVisible();
          await expect(login).toBeFocused();
        }
      } else {
        await expect(page.locator('#race-overlay')).toHaveJSProperty('scrollTop', 0);
        await page.locator('#result-cloud-login').tap({ trial: true });
        const details = page.locator('.wave3-demo-results__toggle');
        await details.tap();
        await expect(details).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('.wave3-demo-results__details')).toBeInViewport({ ratio: 1 });
        await primary.tap({ trial: true });
        await details.tap();
      }
      await page.locator('#again-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
    });
  });
}

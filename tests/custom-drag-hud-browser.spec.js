import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { openSettingsSection } from './helpers/settings-browser.js';
import { settled, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const layoutKey = 'skyline-rush-controls-layout-v2';
const noOverlap = (a, b) => a.x + a.width <= b.x || b.x + b.width <= a.x ||
  a.y + a.height <= b.y || b.y + b.height <= a.y;

for (const [orientation, width, height] of [['portrait', 390, 844], ['landscape', 844, 390]]) {
  test.describe(`custom HUD ${orientation}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', gameplaySearch: '?seed=12345' });
    test('saves a real layout drag before Start and keeps the gauge and custom control reachable', async ({ gameplayPage: page, context }) => {
      test.setTimeout(ciTimeout(80_000));
      const phase = page.locator('body');
      const button = page.locator('#touch-controls button[data-control="nitro"]');
      const gauge = page.locator('#live-speedometer');
      const savedLayout = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), layoutKey);
      await waitForHome(page);
      await openSettingsSection(page, 'driving');
      await page.locator('[data-controls="mode"][value="buttons"]').check();
      await page.locator('#layout-edit').tap();
      await expect(phase).toHaveClass(/layout-editing/);
      const cd = await context.newCDPSession(page);
      const moveTo = async (x, y) => {
        const box = await button.boundingBox();
        await cd.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
        await cd.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
        await cd.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      await moveTo(width * .78, height * .58);
      await expect(button).toHaveClass(/is-positioned/);
      const first = await savedLayout();
      expect(first[orientation].nitro.x).toBeCloseTo(.78, 1);
      await page.locator('#layout-done').tap();
      await page.reload();
      await waitForHome(page);
      await page.locator('#start-button').tap();
      await expect(phase).toHaveAttribute('data-phase', 'countdown');
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(phase).toHaveAttribute('data-phase', 'racing');
      await expect(page.locator('#countdown')).toBeHidden();
      await expect(gauge).toBeVisible();
      await expect(button).toHaveClass(/is-positioned/);
      expect(await savedLayout()).toEqual(first);
      const initialGauge = await gauge.boundingBox();

      // Now move the control deliberately onto the gauge itself. Settings/Pause
      // are real actions; never replace the saved coords with synthetic defaults.
      await page.locator('#pause-button').tap();
      await settled(page.locator('#race-overlay .overlay-content'));
      await openSettingsSection(page, 'driving');
      await page.locator('#layout-edit').tap();
      await moveTo(initialGauge.x + initialGauge.width / 2, initialGauge.y + initialGauge.height / 2);
      const collision = await savedLayout();
      expect(collision[orientation].nitro).not.toEqual(first[orientation].nitro);
      await page.locator('#layout-done').tap();
      await page.locator('#resume-button').tap();
      await expect(phase).toHaveAttribute('data-phase', 'racing');
      await expect(button).toHaveClass(/is-positioned/);
      await expect.poll(async () => {
        const [speedBox, nitroBox] = await Promise.all([gauge.boundingBox(), button.boundingBox()]);
        return { clear: !!speedBox && !!nitroBox && noOverlap(speedBox, nitroBox), speedBox, nitroBox,
          shift: await gauge.evaluate(node => node.style.translate) };
      }).toMatchObject({ clear: true });
      const [speedBox, nitroBox] = await Promise.all([gauge.boundingBox(), button.boundingBox()]);
      expect(speedBox.x).toBeGreaterThanOrEqual(0);
      expect(speedBox.x + speedBox.width).toBeLessThan(width / 2);
      expect(Math.abs(speedBox.x - initialGauge.x)).toBeLessThanOrEqual(orientation === 'portrait' ? 1 : 112);
      expect(Math.abs(nitroBox.x + nitroBox.width / 2 - collision[orientation].nitro.x * width)).toBeLessThanOrEqual(1);
      expect(await savedLayout()).toEqual(collision);
      expect(await button.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      })).toBe(true);
      expect(nitroBox.width).toBeGreaterThanOrEqual(44);
    });
  });
}

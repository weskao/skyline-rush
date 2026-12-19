import { expectResultScene } from './helpers/result-scene-browser.js';
import { writeFileSync } from 'node:fs';
import { test } from './helpers/gameplay-browser.js';
import { expect, settled, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const devices = [
  { name: 'portrait tablet', viewport: { width: 820, height: 1180 } },
  { name: 'book fold', viewport: { width: 844, height: 390 }, axis: 'vertical', from: 410, to: 434 },
  { name: 'tabletop fold', viewport: { width: 600, height: 900 }, axis: 'horizontal', from: 435, to: 465 },
];
for (const { name, viewport, axis, from, to } of devices) {
  test.describe(name, () => {
    test.use({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce', keepAcquisitionOpen: true });

    test('victory and reward stay reachable with settings above results and retry underneath', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(65_000));
      const cdp = axis ? await page.context().newCDPSession(page) : null;
      if (cdp) {
        await cdp.send('Emulation.setDeviceMetricsOverride', {
          ...viewport, screenWidth: viewport.width, screenHeight: viewport.height, deviceScaleFactor: 0.25, mobile: true,
          displayFeature: { orientation: axis, offset: from, maskLength: to - from },
        });
        await cdp.send('Emulation.setDevicePostureOverride', { posture: { type: 'folded' } });
        await expect(page.locator('body')).toHaveAttribute('data-fold-axis', axis);
      }
      // Run the real award, then close its separate reveal without waiting for
      // the animated car stage to settle. Reveal pointer behavior has its own spec.
      await page.addLocatorHandler(page.locator('#acquisition-reveal[open]'), async reveal => {
        await reveal.locator('.acquisition-continue').evaluate(button => button.click());
      });
      const body = page.locator('body');
      await waitForWorldFrame(page);
      await page.locator('#start-button').tap();
      await expect(body).toHaveAttribute('data-phase', 'countdown');
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(body).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(15_000) });
      await page.evaluate(() => {
        const race = window.gameplay.race;
        race.elapsed = 52;
        Object.assign(race.player, { distance: race.length - 0.1, speed: 60 });
      });
      await expect(body).toHaveAttribute('data-phase', 'finished', { timeout: ciTimeout(15_000) });
      await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', 'victory');
      await expect(page.locator('footer.telemetry')).toBeHidden();
      const overlay = page.locator('#race-overlay');
      await settled(overlay.locator('.overlay-content'));
      await expectResultScene(page, axis ? 0.8 : 0.77);
      const reward = page.locator('.wave3-demo-results--earned');
      const retry = page.locator('#again-button');
      const settings = page.locator('#settings-button');
      const sheet = page.locator('#settings-panel');
      const edges = await overlay.evaluate(node => {
        const { top, right, bottom, left, width } = node.getBoundingClientRect();
        return { top, right, bottom, left, overflow: node.scrollWidth - width };
      });
      await info.attach('result-geometry', { body: JSON.stringify(edges), contentType: 'application/json' });
      if (process.env.OVERLAY_CLEARANCE_SHOTS) {
        const path = info.outputPath('fold-result.png');
        // Playwright's CSS-scale screenshot resets the native hinge override.
        // The same Chromium session can capture without replacing its emulation.
        if (cdp) {
          const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
          writeFileSync(path, Buffer.from(data, 'base64'));
          await expect(body).toHaveAttribute('data-fold-axis', axis);
        } else {
          await page.screenshot({ path, scale: 'css', animations: 'disabled' });
        }
      }
      expect.soft(edges.left).toBeCloseTo(0);
      expect.soft(edges.right).toBeCloseTo(viewport.width);
      expect.soft(edges.bottom).toBeCloseTo(viewport.height);
      if (axis === 'horizontal') expect.soft(edges.top).toBeGreaterThanOrEqual(to);
      else expect.soft(edges.top).toBeCloseTo(0);
      expect.soft(edges.overflow).toBeLessThanOrEqual(1);
      await expect(reward).toBeVisible();
      const fitHinge = async locator => {
        if (!axis) return;
        const box = await locator.boundingBox();
        const [start, end] = axis === 'vertical' ? [box.x, box.x + box.width] : [box.y, box.y + box.height];
        expect.soft(start >= to - .5 || end <= from + .5, `hinge overlaps ${locator}`).toBe(true);
      };
      await fitHinge(settings);
      // The tabletop receipt is taller than its pane. Measure real visible
      // positions after native scrolling rather than offscreen layout boxes.
      for (const item of [retry, reward]) {
        if (axis === 'horizontal') {
          await item.scrollIntoViewIfNeeded();
          await expect(item).toBeInViewport({ ratio: .98 });
        }
        await fitHinge(item);
      }
      const details = reward.locator('.wave3-demo-results__toggle');
      if (await details.isVisible()) {
        await details.tap();
        await expect(details).toHaveAttribute('aria-expanded', 'true');
        await expect(reward.locator('.wave3-demo-results__details')).toBeVisible();
        await details.tap();
      }
      await retry.tap({ trial: true });
      await settings.tap();
      await settled(sheet);
      expect(await sheet.evaluate(el => el.matches(':modal'))).toBe(true);
      await fitHinge(sheet);
      await sheet.locator('[data-settings-section="audio"]').tap();
      await expect(sheet.locator('[data-settings-section="audio"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(body).toHaveAttribute('data-phase', 'finished', { timeout: ciTimeout(15_000) });
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      await expect(settings).toBeFocused();
      await retry.tap();
      await expect(body).toHaveAttribute('data-phase', /countdown|racing/);
    });
  });
}

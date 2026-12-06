import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { settled } from './helpers/test.js';

for (const [name, width, height, touch] of [
  ['desktop', 1440, 900, false],
  ['landscape phone', 844, 390, true],
  ['tablet', 820, 1180, true],
]) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });

    test('the same settings gear opens at home, paused, and finished', async ({ gameplayPage: page }) => {
      const gear = page.locator('#settings-button');
      const dialog = page.locator('#settings-panel');
      const body = page.locator('body');
      const openAndClose = async phase => {
        await expect(gear).toBeVisible();
        await gear.click();
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveJSProperty('open', true);
        await expect(dialog.locator('#settings-close')).toBeFocused();
        await expect.poll(() => page.evaluate(() => {
          const modal = document.querySelector('#settings-panel');
          const rect = modal.querySelector('#settings-close').getBoundingClientRect();
          return modal.matches(':modal') && modal.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
        })).toBe(true);
        if (phase === 'finished') {
          const retry = page.locator('#again-button');
          await retry.evaluate(el => el.focus());
          await expect(retry).not.toBeFocused();
        }
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(gear).toBeFocused();
        await expect(body).toHaveAttribute('data-phase', phase);
      };

      await openAndClose('ready');
      // The 3-2-1 can end before a slow runner's next expect: count gear-visible countdown frames in the page.
      await page.evaluate(() => {
        const seen = window.__countdownGear = { frames: 0, gear: 0 };
        const sample = () => {
          if (document.body.dataset.phase === 'countdown') { seen.frames++; if (document.querySelector('#settings-button')?.checkVisibility()) seen.gear++; }
          if (document.body.dataset.phase !== 'racing') requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      await page.locator('#start-button').click();
      await expect(body).toHaveAttribute('data-phase', 'countdown');
      await expect.poll(() => page.evaluate(() => window.__countdownGear.frames)).toBeGreaterThan(0);
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(body).toHaveAttribute('data-phase', 'racing');
      const counted = await page.evaluate(() => window.__countdownGear);
      expect(counted.frames).toBeGreaterThan(0);
      expect(counted.gear).toBe(0);
      await expect(gear).toBeHidden();
      await page.locator('#pause-button').click();
      await expect(body).toHaveAttribute('data-phase', 'paused');
      await expect(page.locator('#race-overlay button[aria-controls="settings-panel"]')).toHaveCount(0);
      await openAndClose('paused');
      if (name === 'landscape phone') {
        await gear.click();
        const audio = dialog.locator('[data-settings-section="audio"]');
        await audio.tap();
        await audio.focus();
        await page.setViewportSize({ width: 480, height: 270 });
        await expect(audio).toBeFocused();
        await expect(audio).toHaveAttribute('aria-pressed', 'true');
        await expect(dialog.locator('#settings-audio')).toBeVisible();
        const done = dialog.locator('.settings-done');
        await expect(done).toBeInViewport({ ratio: .99 });
        await done.tap();
        await expect(dialog).toBeHidden();
        await expect(gear).toBeFocused();
        await expect(body).toHaveAttribute('data-phase', 'paused');
        await page.setViewportSize({ width, height });
      }
      await page.locator('#resume-button').click();
      await expect(body).toHaveAttribute('data-phase', 'racing');
      await expect(gear).toBeHidden();

      await page.evaluate(() => {
        const { race } = window.gameplay;
        race.elapsed = 80;
        Object.assign(race.player, { distance: race.length - 10, speed: 60 });
      });
      await expect(body).toHaveAttribute('data-phase', 'finished');
      const overlay = page.locator('#race-overlay');
      await settled(overlay.locator('.overlay-content'));
      await expect(overlay).toHaveCSS('inset', '0px');
      await openAndClose('finished');
      if (name !== 'landscape phone') return;

      // The result keeps its live buttons during unfolding / tabletop rotation.
      const applyFold = async (segments, viewport, axis) => {
        await page.setViewportSize(viewport);
        await page.evaluate(segments => {
          Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
          window.dispatchEvent(new Event('resize'));
        }, segments);
        await expect(body).toHaveAttribute('data-fold-axis', axis);
      };
      const again = page.locator('#again-button');
      await applyFold([{ left: 0, top: 0, width: 410, height: 390 },
        { left: 434, top: 0, width: 410, height: 390 }], { width: 844, height: 390 }, 'vertical');
      await expect(overlay).toHaveCSS('inset', '0px');
      await again.tap({ trial: true });
      await expect.poll(() => again.boundingBox().then(rect => rect.x >= 434 && rect.x + rect.width <= 844)).toBe(true);
      await applyFold([{ left: 0, top: 0, width: 600, height: 430 },
        { left: 0, top: 460, width: 600, height: 440 }], { width: 600, height: 900 }, 'horizontal');
      await again.tap({ trial: true });
      await expect.poll(() => again.boundingBox().then(rect => rect.y >= 460 && rect.y + rect.height <= 900)).toBe(true);
      await openAndClose('finished');
    });
  });
}

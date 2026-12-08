import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { toggleSettingsSection } from './helpers/settings-browser.js';
import { ciTimeout } from './helpers/ci.js';

const cases = [
  ['desktop', 1440, 900, false, 'classic'],
  ['portrait', 390, 844, true, 'gauntlet'],
  ['landscape', 844, 390, true, 'classic'],
  ['cover tutorial', 320, 568, true, 'tutorial'],
  ['emulated fold', 844, 390, true, 'classic'],
];
for (const [name, width, height, touch, mode] of cases) {
  test.describe(`unified speed face · ${name}`, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });

    test('one live face scales inside its dock without replacing real speed or controls', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      const activate = touch ? 'tap' : 'click';
      if (name === 'emulated fold') {
        await page.addInitScript(() => Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: [
          { left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 },
        ] } }));
        await page.reload();
        await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
      }
      await waitForHome(page);
      if (mode === 'tutorial') {
        await toggleSettingsSection(page, 'driving');
        await page.locator('#tutorial-open')[activate]();
        await expect(page.locator('#tutorial-coach')).toHaveAttribute('data-step', 'throttle');
      } else {
        if (mode !== 'classic') await clickLobbyOption(page, `button[data-race-mode="${mode}"]`, activate);
        await page.locator('#start-button')[activate]();
      }
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(25_000) });
      await expect(page.locator('#countdown')).toBeHidden();

      const gauge = page.locator('.speedometer'), face = gauge.locator('#speedometer-face');
      const numeric = face.locator('#speed'), ticks = face.locator('.speed-ticks > i');
      await expect(gauge).toHaveCount(1);
      await expect(face.locator('#speed-needle')).toHaveCount(1);
      await expect(ticks).toHaveCount(24);
      await expect(face.locator('.speed-housing')).toBeVisible();
      await expect(face.locator('.speed-reference-rim')).toHaveCSS('opacity', '1');
      await expect(numeric).toHaveCSS('font-style', 'italic');
      await expect(face.locator('.speed-number > span')).toHaveText('KM/H');
      const layout = await face.evaluate(el => {
        const [f, d, u] = [el, el.querySelector('#speed'), el.querySelector('.speed-number > span')]
          .map(node => node.getBoundingClientRect());
        const points = [...el.querySelectorAll('.speed-ticks > i')].map(n => n.getBoundingClientRect());
        return {
          f: [f.x, f.y, f.width, f.height],
          aligned: Math.abs(d.left + d.right - u.left - u.right) <= 1.5 && u.top >= d.bottom - 1,
          inside: d.top >= f.top && u.bottom <= f.bottom,
          arc: points[11].top < points[0].top - 12 && points[11].top < points[23].top - 12,
        };
      });
      const [x, y, w, h] = layout.f;
      expect([layout.aligned, layout.inside, layout.arc]).toEqual([true, true, true]);
      expect(w / h).toBeCloseTo(200 / 110, 1);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(width);
      expect(y + h).toBeLessThanOrEqual(height);

      // Seed actual player state, never a disconnected readout. The game
      // remains responsible for both the digits and the active segment prefix.
      await page.evaluate(() => {
        const { player } = window.gameplay.race;
        player.effects.ghost = 10;
        player.speed = 80;
      });
      await expect.poll(async () => Number(await numeric.textContent())).toBeGreaterThan(240);
      await expect.poll(() => face.locator('.speed-ticks > i.active').count()).toBeGreaterThan(15);
      if (process.env.MOTORSPORT_VISUAL) {
        await face.screenshot({ path: info.outputPath('unified-speed-face.png'), scale: 'css' });
        await page.screenshot({ path: info.outputPath('unified-hud-in-race.png'), scale: 'css' });
      }
      await page.emulateMedia({ forcedColors: 'active' });
      await expect(face.locator('.speed-reference-rim')).toHaveCSS('opacity', '0');
      await expect(numeric).toBeVisible();
    });
  });
}

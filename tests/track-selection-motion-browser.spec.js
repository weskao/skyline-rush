import { expect, gotoHome, settled, test } from './helpers/test.js';

for (const [width, height, touch, rim] of [
  [1920, 1080, false, 'atlas-selected-rim'],
  [390, 844, true, 'atlas-selected-compact-rim'],
  [320, 568, true, 'atlas-selected-compact-rim'],
]) {
  test.describe(`Atlas selection at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'no-preference' });
    test('stages one badge and one non-looping rim motion without changing the current track', async ({ page }, info) => {
      await page.addInitScript(() => {
        localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
        localStorage.setItem('skyline-rush-locale', 'zh-TW');
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
          return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...args);
        };
      });
      const activate = touch ? 'tap' : 'click';
      await gotoHome(page);
      await page.locator('#lobby-tracks-toggle')[activate]();
      const atlas = page.locator('#track-chooser');
      await settled(atlas);
      const before = atlas.locator('[data-track="coast"]');
      const card = atlas.locator('[data-track="neon"]');
      const mark = card.locator('.track-selection-mark');
      const getRim = el => el.evaluate((card, touch) => {
        const s = getComputedStyle(card, touch ? null : '::before');
        return [s.animationName, s.animationIterationCount];
      }, touch);
      await card[activate]();
      await expect(card).toHaveAttribute('aria-pressed', 'true');
      expect(await getRim(card)).toEqual([rim, '1']);
      expect((await getRim(before))[0]).toBe('none');
      if (!touch) {
        const bevel = await card.evaluate(el => getComputedStyle(el, '::before').backgroundImage);
        expect(bevel.match(/linear-gradient\(/g)).toHaveLength(1);
      }
      await expect(atlas.locator('.track-selection-mark:visible')).toHaveCount(1);
      await expect(mark.locator('svg')).toBeVisible();
      await expect(mark).toHaveAttribute('aria-hidden', 'true');
      await expect(mark).toHaveCSS('pointer-events', 'none');
      await expect(mark).toHaveCSS('clip-path', /^polygon\(/);
      await expect(before).toHaveAttribute('aria-current', 'true');
      await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'coast');
      await expect(atlas.locator('#track-choose-confirm')).toBeInViewport();
      if (process.env.MOTORSPORT_VISUAL) {
        await page.screenshot({ path: info.outputPath('track-staged-badge.png'), animations: 'disabled', scale: 'css' });
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      expect((await getRim(card))[0]).toBe('none');
      await expect(mark).toHaveCSS('animation-name', 'none');
      await expect(mark.locator('svg')).toBeVisible();
      await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'active' });
      expect((await getRim(card))[0]).toBe('none');
      await expect(mark).toHaveCSS('animation-name', 'none');
      await expect(mark.locator('svg')).toBeVisible();
    });
  });
}

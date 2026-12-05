import { expect, gotoHome, settled, test, waitForWorldFrame } from './helpers/test.js';

for (const [width, height, locale] of [[844, 390, 'zh-TW'], [740, 360, 'en']]) {
  test.describe(`Pause action rail ${width}×${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('keeps restart readable beside leave and map, and restores the race', async ({ page }) => {
      await page.addInitScript(value => {
        localStorage.setItem('skyline-rush-locale', value);
        localStorage.setItem('skyline-rush-music', 'off');
      }, locale);
      await gotoHome(page);
      await waitForWorldFrame(page);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await page.locator('#start-button').tap();
      await page.locator('#pause-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
      const overlay = page.locator('#race-overlay');
      await settled(overlay);
      for (const id of ['resume-button', 'again-button', 'pause-leave', 'pause-route-map']) {
        const control = overlay.locator('#' + id);
        await expect(control).toBeVisible();
        expect(await control.evaluate(button => {
          const box = button.getBoundingClientRect();
          const target = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          return box.width >= 44 && box.height >= 44 && !!target && button.contains(target);
        }), id).toBe(true);
      }
      const restart = overlay.locator('#again-button');
      const lines = await restart.locator('[data-i18n="result.again"]').evaluate(label => {
        const range = document.createRange();
        range.selectNodeContents(label);
        return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size;
      });
      expect(lines, 'restart must not wrap into isolated characters').toBeLessThanOrEqual(locale === 'zh-TW' ? 1 : 2);
      await overlay.locator('#pause-route-map').tap();
      const preview = page.locator('#route-map-preview');
      await settled(preview);
      await preview.locator('.route-preview-close').tap();
      await expect(preview).toBeHidden();
      await expect(overlay.locator('#pause-route-map')).toBeFocused();
      await overlay.locator('#resume-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /^(countdown|racing)$/);
    });
  });
}

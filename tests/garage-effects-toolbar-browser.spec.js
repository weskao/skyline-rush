import { openGarageSection } from './helpers/garage-browser.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';

for (const [width, height, locale, fold] of [
  [320, 740, 'zh-TW', false],
  [390, 844, 'en-US', false],
  [568, 320, 'en-US', false],
  [844, 390, 'zh-TW', false],
  [884, 720, 'zh-TW', true],
  [820, 1180, 'en-US', false],
  [1440, 900, 'zh-TW', false],
]) {
  test.describe(`Effects toolbar ${width}×${height} ${locale}`, () => {
    test.use({ hasTouch: width !== 1440, viewport: { width, height }, reducedMotion: 'reduce' });
    test('keeps every category reachable on entry and after a category jump', async ({ page }) => {
      await page.addInitScript(({ locale, fold }) => {
        localStorage.setItem('skyline-rush-locale', locale);
        if (fold) Object.defineProperty(window, 'viewport', { value: { segments: [
          { left: 0, top: 0, width: 430, height: 720 },
          { left: 454, top: 0, width: 430, height: 720 },
        ] } });
      }, { locale, fold });
      await gotoHome(page);
      await openGarage(page);
      await openGarageSection(page, 'effects');
      if (fold) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
      const toolbar = page.locator('.garage-vfx-toolbar');
      const index = toolbar.locator('.garage-vfx-index');
      const tabs = index.getByRole('button');
      const info = toolbar.locator('#garage-vfx-info');
      await expect(tabs).toHaveCount(5);
      const fit = async () => {
        const stage = await toolbar.evaluate(el => {
          const nav = el.querySelector('.garage-vfx-index');
          const button = el.querySelector('#garage-vfx-info');
          const rect = button.getBoundingClientRect();
          const rail = nav.getBoundingClientRect();
          const pane = el.closest('.garage-catalog-scroll').getBoundingClientRect();
          return { sameRow: Math.abs(rect.y + rect.height / 2 - rail.y - rail.height / 2) <= 2,
            width: rect.width, height: rect.height, fits: rect.left >= pane.left - 1 && rect.right <= pane.right + 1 };
        });
        expect(stage).toEqual({ sameRow: true, width: 44, height: 44, fits: true });
        const before = await info.boundingBox();
        for (const tab of await tabs.all()) {
          await tab.scrollIntoViewIfNeeded();
          const state = await tab.evaluate(button => {
            const r = button.getBoundingClientRect(), rail = button.closest('nav').getBoundingClientRect();
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return { w: r.width, h: r.height, fits: r.left >= rail.left - 1 && r.right <= rail.right + 1,
              hit: button.contains(hit) };
          });
          expect(state.w).toBeGreaterThanOrEqual(44);
          expect(state.h).toBeGreaterThanOrEqual(44);
          expect(state.fits).toBe(true);
          expect(state.hit).toBe(true);
        }
        // Scrolling categories does not move the info action or its 44 px hit target.
        expect(await info.boundingBox()).toEqual(before);
      };
      await expect(index.locator('[aria-current="true"]')).toHaveCount(0);
      await fit();
      const last = tabs.last();
      await (width === 1440 ? last.click() : last.tap());
      await expect(last).toHaveAttribute('aria-current', 'true');
      const target = await last.getAttribute('aria-controls');
      await expect(page.locator('#' + target)).toBeFocused();
      await fit();
      await (width === 1440 ? info.click() : info.tap());
      await expect(info).toHaveAttribute('aria-expanded', 'true');
      await expect(toolbar.locator('#garage-vfx-terms')).toBeVisible();
      if (width === 844 && process.env.SHOP_ALIGNMENT_CAPTURE)
        await page.screenshot({ path: `${process.env.SHOP_ALIGNMENT_CAPTURE}/effects-info-landscape.png` });
    });
  });
}

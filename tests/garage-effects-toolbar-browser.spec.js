import { openGarageSection } from './helpers/garage-browser.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';

for (const [width, height, locale, fold] of [
  [320, 740, 'zh-TW', false],
  [390, 844, 'en-US', false],
  [568, 320, 'en-US', false],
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
        const data = await toolbar.evaluate(el => {
          const nav = el.querySelector('.garage-vfx-index');
          const outer = nav.getBoundingClientRect();
          const px = el.closest('.garage-catalog-scroll').getBoundingClientRect();
          const controls = [...nav.querySelectorAll('button'), el.querySelector('#garage-vfx-info')];
          return controls.map(button => {
            const r = button.getBoundingClientRect();
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            const fits = button.id === 'garage-vfx-info' ||
              (r.left >= outer.left - 1 && r.right <= outer.right + 1);
            return { name: button.getAttribute('aria-label'), w: r.width, h: r.height,
              fits: fits && r.left >= px.left - 1 && r.right <= px.right + 1,
              hit: button.contains(hit) };
          });
        });
        for (const {name, w, h, fits, hit} of data) {
          expect(name).toBeTruthy();
          expect(w, name).toBeGreaterThanOrEqual(44);
          expect(h, name).toBeGreaterThanOrEqual(44);
          expect(fits, name + ' must not need horizontal scrolling').toBe(true);
          expect(hit, name + ' must be directly tappable').toBe(true);
        }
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
    });
  });
}

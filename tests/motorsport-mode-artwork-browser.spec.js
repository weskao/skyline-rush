import { expect, gotoHome, test } from './helpers/test.js';
import { openLobbyModes } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';

for (const profile of [
  { width: 1440, height: 900, touch: false, locale: 'en' },
  { width: 390, height: 844, touch: true, locale: 'zh-TW' },
  { width: 844, height: 390, touch: true, locale: 'zh-TW' },
]) {
  test.describe(`mode artwork ${profile.width}x${profile.height}`, () => {
    test.use({ viewport: { width: profile.width, height: profile.height }, hasTouch: profile.touch, isMobile: profile.touch, reducedMotion: 'reduce' });

    test('twelve transparent badges decode while the chooser and rules remain operable', async ({ page }, info) => {
      test.setTimeout(ciTimeout(110_000));
      await page.addInitScript(locale => localStorage.setItem('skyline-rush-locale', locale), profile.locale);
      await gotoHome(page);
      const gallery = page.locator('#lobby-mode-options');
      // The three visible featured cards should never flash the generic fallback
      // when the player opens the gallery; scrolling can still load the lower grid.
      const featured = gallery.locator('button:is([data-race-mode=classic], [data-mode-plate=time], [data-race-mode=elimination]) .mode-glyph');
      await expect(featured).toHaveCount(3);
      for (const icon of await featured.all()) {
        await expect(icon.locator('img')).toHaveAttribute('loading', 'eager');
        await expect(icon).toHaveAttribute('data-decoded', '');
      }
      const other = gallery.locator('button[data-race-mode="custom"] .mode-glyph img');
      await expect(other).toHaveAttribute('loading', 'lazy');
      await openLobbyModes(page);
      await expect(gallery.getByRole('heading', { name: profile.touch ? '選擇遊戲模式' : 'Choose a game mode' })).toBeVisible();
      const choices = gallery.locator('button[data-race-mode]');
      await expect(choices).toHaveCount(12);
      for (const tile of await choices.all()) {
        await tile.scrollIntoViewIfNeeded();
        const art = tile.locator('.mode-glyph img');
        await expect(art).toBeVisible();
        const proof = await art.evaluate(async img => {
          await img.decode();
          const n = img.naturalWidth;
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = n;
          const cx = canvas.getContext('2d');
          cx.drawImage(img, 0, 0);
          const pixels = cx.getImageData(0, 0, n, n).data;
          let left = n, top = n, right = 0, bottom = 0;
          for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            if (pixels[(y * n + x) * 4 + 3] <= 16) continue;
            left = Math.min(left, x); top = Math.min(top, y);
            right = Math.max(right, x); bottom = Math.max(bottom, y);
          }
          const box = img.getBoundingClientRect();
          const tile = img.closest('button').getBoundingClientRect();
          const label = img.closest('button').querySelector('[data-i18n]').getBoundingClientRect();
          const overlap = Math.min(box.right, label.right) > Math.max(box.left, label.left) &&
            Math.min(box.bottom, label.bottom) > Math.max(box.top, label.top);
          return {
            mode: img.closest('button').dataset.raceMode,
            url: img.currentSrc.endsWith(`/${img.closest('button').dataset.raceMode}@3x.webp`),
            natural: [n, img.naturalHeight], css: [box.width, box.height],
            padding: Math.min(left, top, n - right - 1, n - bottom - 1),
            subject: Math.max(right - left, bottom - top),
            within: box.left >= tile.left - 1 && box.right <= tile.right + 1 &&
              box.top >= tile.top - 1 && box.bottom <= tile.bottom + 1,
            overlap, height: tile.height,
          };
        });
        expect(proof.url).toBe(true);
        expect(proof.natural).toEqual([120, 120]);
        expect(proof.css.map(Math.round)).toEqual([40, 40]);
        expect(proof.padding).toBeGreaterThanOrEqual(10);
        expect(proof.subject).toBeGreaterThan(68);
        expect(proof.height).toBeGreaterThanOrEqual(44);
        expect(proof.within).toBe(true);
        expect(proof.overlap, proof.mode + ' art must not overlap its label').toBe(false);
      }
      const custom = gallery.locator('button[data-race-mode="custom"]');
      if (!profile.touch) {
        await page.emulateMedia({ forcedColors: 'active' });
        await expect(custom.locator('svg')).toBeVisible();
        await expect(custom.locator('img')).toBeHidden();
        await page.emulateMedia({ forcedColors: 'none' });
      }
      if (process.env.MOTORSPORT_VISUAL) await gallery.screenshot({ path: info.outputPath('gallery-icons.png') });
      await custom.click();
      await expect(custom).toHaveAttribute('aria-pressed', 'true');
      const done = gallery.locator('#mode-gallery-done');
      if (await done.isVisible()) await done.click();
      await expect(page.locator('#lobby-modes-toggle')).toHaveAttribute('aria-expanded', 'false');
      const rules = page.locator('#race-mode-rules > summary');
      await expect(rules).toBeVisible();
      await expect(rules).toHaveCSS('min-height', '44px');
      await expect(page.locator('#mode-rules-summary .rule-summary-chip')).toHaveCount(7);
      await rules.click();
      await page.locator('[data-race-preset="traffic"]').click();
      await expect(page.locator('[data-race-preset="traffic"]')).toHaveAttribute('aria-pressed', 'true');
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('custom-workbench.png') });
    });
  });
}

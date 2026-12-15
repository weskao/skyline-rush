import { expect, test, gotoHome, openGarage } from './helpers/test.js';
import { CARS } from '../src/car-catalog.ts';

for (const { width, height, locale } of [
  { width: 320, height: 740, locale: 'zh-TW' },
  { width: 390, height: 844, locale: 'en-US' },
  { width: 568, height: 320, locale: 'en-US' },
  { width: 844, height: 390, locale: 'zh-TW' },
]) {
  test.describe(`mobile car cards ${width}×${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, locale, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('shows each full silhouette above its label without growing the buttons', async ({ page }, info) => {
      await gotoHome(page);
      await openGarage(page, 'tap');
      const garage = page.locator('#garage-screen');
      for (const studio of [false, true]) {
        if (studio) {
          await garage.locator('#garage-studio-open').tap();
          await expect(garage).toHaveAttribute('data-page', 'studio');
        }
        // Measure all cards, including the ones below the catalog fold. The
        // production lazy loading has its own coverage in the artwork suite.
        await garage.locator('.garage-car-options .garage-car-art img').evaluateAll(images => {
          for (const image of images) image.loading = 'eager';
        });
        for (const id of Object.keys(CARS)) {
          const card = garage.locator(`.garage-car-options [data-car="${id}"]`);
          const photo = card.locator('.garage-car-art img');
          await expect(photo).toHaveJSProperty('naturalWidth', 432);
          await expect(photo).toHaveJSProperty('naturalHeight', 198);
          const size = await card.evaluate(button => {
            const card = button.getBoundingClientRect();
            const img = button.querySelector('.garage-car-art img');
            const bitmap = img.getBoundingClientRect();
            const frame = img.closest('.garage-car-art').getBoundingClientRect();
            const name = button.querySelector('.garage-car-name');
            const range = document.createRange();
            range.selectNodeContents(name);
            const copy = range.getBoundingClientRect();
            const scale = Math.min(bitmap.width / img.naturalWidth, bitmap.height / img.naturalHeight);
            return {
              imageWidth: img.naturalWidth * scale,
              usesFrame: Math.abs(scale - Math.min(frame.width / img.naturalWidth, frame.height / img.naturalHeight)) < .01,
              imageHeight: img.naturalHeight * scale,
              labelLines: range.getClientRects().length,
              narrowFrame: frame.width < 78,
              cardHeight: card.height,
              separated: bitmap.bottom <= copy.top + .5,
              padded: bitmap.x >= card.left + 3 && bitmap.right <= card.right - 3 && bitmap.y >= card.top + 2,
              labelFits: copy.x >= card.left + 3 && copy.right <= card.right - 3 && copy.bottom <= card.bottom - 1,
              fits: getComputedStyle(img).objectFit === 'contain',
            };
          });
          expect(size, id).toMatchObject({ separated: true, padded: true, labelFits: true, fits: true, usesFrame: true });
          // Keep the full model name on short side rails; a wrapped label
          // leaves a shorter, but still fully used, art frame.
          expect(size.imageWidth, id).toBeGreaterThanOrEqual(size.labelLines > 1 || size.narrowFrame ? 60 : 78);
          expect(size.imageHeight, id).toBeGreaterThanOrEqual(size.labelLines > 1 || size.narrowFrame ? 28 : 36);
          expect(size.cardHeight, id).toBeGreaterThanOrEqual(44);
          expect(size.cardHeight, id).toBeLessThanOrEqual(width > height && !studio ? 68 : width > height ? 78 : 65);
        }
        const first = garage.locator('.garage-car-options [data-car="roadster"]');
        await first.scrollIntoViewIfNeeded();
        await expect(first).toHaveAttribute('aria-pressed', 'true');
        if (studio) await page.screenshot({ path: info.outputPath(`actual-car-cards-${width}x${height}.png`), scale: 'css' });
      }
    });
  });
}

import { expect, test, gotoHome, openGarage } from './helpers/test.js';
import { AVAILABLE_CARS as CARS } from '../src/car-catalog.ts';
import { CATALOGS, SUPPORTED_LOCALES } from '../src/i18n.ts';

const mobileViewports = [
  { width: 320, height: 740 },
  { width: 390, height: 844 },
  { width: 568, height: 320 },
  { width: 800, height: 390 },
  { width: 844, height: 390 },
];

for (const { width, height } of mobileViewports) for (const locale of SUPPORTED_LOCALES) {
  test.describe(`mobile car cards ${width}×${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, locale, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('shows each full silhouette above its label without growing the buttons', async ({ page }, info) => {
      // Static art and captions are independent of the live stage shader quality.
      await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: false })));
      await gotoHome(page);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await openGarage(page, 'tap');
      const garage = page.locator('#garage-screen');
      for (const studio of [false, true]) {
        if (studio) {
          await garage.locator('#garage-studio-open').tap();
          await expect(garage).toHaveAttribute('data-page', 'studio');
        }
        // Measure all cards, including the ones below the catalog fold. The
        // production lazy loading has its own coverage in the artwork suite.
        const images = garage.locator('.garage-car-options .garage-car-art img');
        await images.evaluateAll(list => { for (const image of list) image.loading = 'eager'; });
        await expect.poll(() => images.evaluateAll(list => list.map(image => [image.naturalWidth, image.naturalHeight])))
          .toEqual(Object.keys(CARS).map(() => [432, 198]));
        for (const id of Object.keys(CARS)) {
          const card = garage.locator(`.garage-car-options [data-car="${id}"]`);
          const name = CATALOGS[locale][`car.${id}`];
          expect(name, `missing car name: ${locale}/${id}`).toBeTruthy();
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
              name: name.textContent.trim(),
              ariaLabel: button.getAttribute('aria-label'),
              native: [img.naturalWidth, img.naturalHeight],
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
          expect(size, id).toMatchObject({
            name, ariaLabel: name, native: [432, 198],
            separated: true, padded: true, labelFits: true, fits: true, usesFrame: true,
          });
          // Keep the full model name on short side rails; a wrapped label
          // leaves a shorter, but still fully used, art frame.
          expect(size.imageWidth, id).toBeGreaterThanOrEqual(size.labelLines > 1 || size.narrowFrame ? 60 : 78);
          expect(size.imageHeight, id).toBeGreaterThanOrEqual(size.labelLines > 1 || size.narrowFrame ? 28 : 36);
          expect(size.labelLines, `${studio ? 'Studio' : 'Garage'} / ${id}`).toBeLessThanOrEqual(2);
          expect(size.cardHeight, id).toBeGreaterThanOrEqual(44);
          expect(size.cardHeight, id).toBeLessThanOrEqual(width > height && !studio ? 68 : width > height ? 78 : 65);
        }
        const first = garage.locator('.garage-car-options [data-car="roadster"]');
        await first.scrollIntoViewIfNeeded();
        await expect(first).toHaveAttribute('aria-pressed', 'true');
        await expect(first).toHaveAccessibleName(CATALOGS[locale]['car.roadster']);
        if (studio) await page.screenshot({ path: info.outputPath(`actual-car-cards-${width}x${height}.png`), scale: 'css' });
      }
    });
  });
}

import { writeFile } from 'node:fs/promises';
import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { openViewOptions } from './helpers/garage-browser.js';

for (const { width, height, showroomRatio } of [
  { width: 390, height: 844, showroomRatio: .44 },
  { width: 844, height: 390, showroomRatio: .69 },
  { width: 800, height: 383, showroomRatio: .69 },
  { width: 667, height: 375, showroomRatio: .69 },
]) {
  const portrait = height > width;
  test.describe(`Motorsport Garage showroom ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true });

    test('Studio leaves the vehicle dominant and its real catalog dock usable', async ({ page }, info) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await gotoHome(page);
      await openGarage(page, 'tap');
      await page.locator('#garage-studio-open').tap();
      const garage = page.locator('#garage-screen');
      const preview = garage.locator('#garage-preview');
      const collection = garage.locator('.garage-collection');
      await expect(garage).toHaveAttribute('data-page', 'studio');
      await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
      await expect(garage.locator('canvas')).toHaveCount(1);

      const showroom = await preview.boundingBox();
      const catalog = await collection.boundingBox();
      const grid = await garage.evaluate(el => ({ layout: el.dataset.garageLayout, columns: getComputedStyle(el).gridTemplateColumns,
        workspace: getComputedStyle(el.querySelector('.garage-layout')).gridTemplateColumns }));
      await writeFile(info.outputPath('early-geometry.json'), JSON.stringify({ showroom, catalog, grid }, null, 2));
      if (portrait) {
        expect(showroom.height / height, 'showroom height share').toBeGreaterThanOrEqual(showroomRatio);
        expect(catalog.y).toBeGreaterThanOrEqual(showroom.y + showroom.height);
      } else {
        expect(showroom.width / width, 'showroom width share').toBeGreaterThanOrEqual(showroomRatio);
        expect(catalog.x).toBeGreaterThanOrEqual(showroom.x + showroom.width);
      }

      for (const car of ['roadster', 'riftfin-t2']) {
        await expect(collection.locator(`[data-car="${car}"]`)).toBeInViewport({ ratio: portrait ? .99 : .5 });
      }
      const primary = ['#garage-zoom-in', '#garage-angle-next', '[data-garage-section="paints"]'];
      for (const selector of primary) await expect(garage.locator(selector)).toBeInViewport({ ratio: .99 });
      await openViewOptions(page);
      for (const button of [...primary, '#garage-auto-rotate', '#garage-reset']) {
        const control = garage.locator(button);
        await control.scrollIntoViewIfNeeded();
        await expect(control).toBeInViewport({ ratio: .99 });
        const hitBox = await control.boundingBox();
        expect(hitBox.width, button).toBeGreaterThanOrEqual(44);
        expect(hitBox.height, button).toBeGreaterThanOrEqual(44);
      }

      const evidence = await page.evaluate(() => ({ locale: document.documentElement.lang,
        dpr: devicePixelRatio, quality: document.body.dataset.vfxQuality }));
      const geometry = info.outputPath('showroom-geometry.json');
      await writeFile(geometry, JSON.stringify({ viewport: { width, height }, showroom, catalog, ...evidence }, null, 2));
      await info.attach('showroom-geometry', { path: geometry, contentType: 'application/json' });
      await page.screenshot({ path: info.outputPath(`garage-motorsport-${width}x${height}.png`), scale: 'css' });
      if (!portrait) {
        // One car locked by stars, one sold for points.
        for (const id of ['cyan-widebody-gt', 'solar-vortex-gt']) {
          const lockedCar = collection.locator(`[data-car="${id}"]`);
          await expect(lockedCar).toHaveAttribute('data-car-access', 'locked');
          await lockedCar.evaluate(el => el.scrollIntoView({ block: 'center' }));
          await expect(lockedCar).toBeInViewport({ ratio: .99 });
          expect((await lockedCar.boundingBox()).height).toBeGreaterThanOrEqual(44);
          await lockedCar.tap();
          await expect(lockedCar).toHaveAttribute('data-car-preview', 'true');
          await expect(lockedCar).toHaveAttribute('data-car-equipped', 'false');
        }
      }
      const angle = garage.locator('#garage-angle-name');
      await garage.locator('#garage-angle-next').tap();
      await expect(angle).toHaveAttribute('data-angle', 'front');
      await garage.locator('[data-garage-section="paints"]').tap();
      await expect(garage.locator('[data-garage-section="paints"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(garage.locator('[data-paint="pearl"]')).toBeVisible();
      if (portrait) expect((await collection.boundingBox()).height).toBeGreaterThan(catalog.height);
    });
  });
}

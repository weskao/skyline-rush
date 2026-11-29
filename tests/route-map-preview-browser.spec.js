import { test, expect, settled } from './helpers/test.js';

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1280, height: 720 }]) {
  test.describe(`route preview ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 1000 });
    test('Home and chooser maps open the same preview without changing the pending race', async ({ page }) => {
      await page.goto('/');
      const hero = page.locator('#lobby-hero-map');
      const preview = page.locator('#route-map-preview');
      await hero.click();
      await settled(preview);
      await expect(preview.locator('svg.route-overview')).toBeVisible();
      const size = await preview.locator('.route-preview-map').boundingBox();
      expect(size.width).toBeGreaterThan(100);
      expect(size.height).toBeGreaterThan(100);
      await page.keyboard.press('Escape');
      await expect(preview).toBeHidden();
      await expect(hero).toBeFocused();
      await page.locator('#lobby-tracks-toggle').click();
      const chooser = page.locator('#track-chooser');
      const before = await chooser.locator('[aria-pressed="true"][data-track]').getAttribute('data-track');
      await chooser.locator('[data-route-preview-for="neon"]').click();
      await settled(preview);
      await expect(preview.locator('.route-preview-map')).toHaveAttribute('data-theme', 'neon');
      await preview.locator('button').click();
      await expect(preview).toBeHidden();
      await expect(chooser).toBeVisible();
      await expect(chooser.locator(`[data-track="${before}"]`)).toHaveAttribute('aria-pressed', 'true');
      await chooser.locator('#track-choose-map').click();
      await expect(preview).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(chooser).toBeVisible();
    });
  });
}

test('preview remains wholly in a foldable pane', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(() => Object.defineProperty(window, 'viewport', { configurable: true, value: {
    segments: [new DOMRect(0, 0, 410, 390), new DOMRect(434, 0, 410, 390)],
  } }));
  await page.goto('/');
  await page.locator('#lobby-hero-map').click();
  const preview = page.locator('#route-map-preview');
  await settled(preview);
  const bounds = await preview.boundingBox();
  expect(bounds.x + bounds.width <= 410 || bounds.x >= 434).toBe(true);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(390);
});

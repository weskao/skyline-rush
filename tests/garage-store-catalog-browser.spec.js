import { openGarageSection, scrollArtworkIntoView } from './helpers/garage-browser.js';
import { test, expect } from './helpers/test.js';
import { selectLocale } from './helpers/locale-browser.js';

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
  test(`non-transactional Store catalog shows honest states at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.locator('#garage-button').click();
    await openGarageSection(page, 'store');
    const catalog = page.locator('#garage-art-source-garage-store-readiness');
    await page.locator('[data-garage-store-open]').click();
    await expect(catalog).toHaveAttribute('open', '');
    await expect(page.locator('[data-garage-store-entry]')).toBeVisible();
    await expect(catalog.locator('[data-store-catalog]')).toBeVisible();
    await expect(catalog.locator('[data-store-phase="coming-soon"]')).toBeVisible();
    await expect(catalog.locator('[data-store-featured]')).toHaveCount(2);
    await expect(catalog.locator('[data-store-card-status]')).toHaveCount(6);
    await expect(catalog.locator('[data-store-purchase-disabled]')).toBeDisabled();
    await expect(catalog.locator('[data-wave3-asset="store-box"] [data-store-card-status]')).toHaveAttribute('data-store-card-status', 'unavailable');
    await expect(catalog.locator('[data-wave3-asset="store-tag"] [data-store-card-status]')).toHaveAttribute('data-store-card-status', 'unavailable');
    await expect(catalog.getByRole('button', { name: /buy|checkout|purchase|claim|pay/i })).toHaveCount(0);
    const before = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => /owned|entitlement|balance|currency|store/i.test(key))));
    await catalog.locator('[data-wave3-asset="store-bundle"]').click();
    await expect(catalog.locator('[data-wave3-selected="store-bundle"]')).toBeVisible();
    await expect(catalog.locator('[data-wave3-asset="store-bundle"]')).toHaveAttribute('aria-pressed', 'true');
    const after = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => /owned|entitlement|balance|currency|store/i.test(key))));
    expect(after).toEqual(before);
    await test.info().attach(`store-catalog-${viewport.width}x${viewport.height}.png`, {
      body: await catalog.screenshot(), contentType: 'image/png',
    });
  });
}

test('Store supports zh-TW and prevents keyboard or mouse purchases', async ({ page }) => {
  await page.goto('/');
  await selectLocale(page, 'zh-TW');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'store');
  const catalog = page.locator('#garage-art-source-garage-store-readiness');
  await catalog.locator('summary').click();
  await expect(catalog.locator('[data-store-catalog]')).toContainText('商店展示');
  await expect(catalog.locator('[data-store-purchase-disabled]')).toHaveText('尚未開放');
  const star = catalog.locator('[data-wave3-asset="store-star"]');
  await scrollArtworkIntoView(star);
  await star.focus();
  await expect(star).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(catalog.locator('[data-wave3-selected="store-star"]')).toBeVisible();
  await expect(catalog.getByRole('button', { name: /購買|付款|領取/ })).toHaveCount(0);
});

test('Store keeps labeled artwork and the disabled action when its WebP is unavailable', async ({ page }) => {
  await page.route('**/store-tag@3x.webp', route => route.abort());
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'store');
  const catalog = page.locator('#garage-art-source-garage-store-readiness');
  await catalog.locator('summary').click();
  const card = catalog.locator('[data-wave3-asset="store-tag"]');
  await card.scrollIntoViewIfNeeded();
  const fallback = card.getByRole('img', { name: 'Label icon' });
  await expect(fallback).toBeInViewport();
  await expect(fallback).toHaveClass(/artwork-fallback/);
  await expect(card.locator('img')).toHaveCount(0);
  await card.click();
  await expect(catalog.locator('[data-wave3-selected="store-tag"]')).toBeVisible();
  await expect(catalog.locator('[data-store-purchase-disabled]')).toBeDisabled();
});

test('Store motion is disabled when the OS requests reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'store');
  const catalog = page.locator('#garage-art-source-garage-store-readiness');
  await catalog.locator('summary').click();
  const transition = await catalog.locator('[data-wave3-asset="store-star"]').evaluate(el => getComputedStyle(el).transitionDuration);
  expect(transition).toBe('0s');
});

test('all six Store illustrations decode at native 3× WebP size with real alpha', async ({ page }) => {
  // Isolate the static source; three tiles can otherwise swap to animated GIFs.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'store');
  const catalog = page.locator('#garage-art-source-garage-store-readiness');
  await catalog.locator('summary').click();
  const ids = ['store-cart','store-box','store-bundle','store-tag','store-star','store-collection'];
  for (const id of ids) {
    const picture = catalog.locator(`[data-wave3-asset="${id}"] img`);
    await picture.scrollIntoViewIfNeeded();
    await expect(picture).toBeInViewport();
    await expect(picture).toHaveAttribute('src', new RegExp(`/${id}@3x\\.webp$`));
    await expect(picture).toHaveJSProperty('naturalWidth', 216);
    await expect(picture).toHaveJSProperty('naturalHeight', 216);
    const alpha = await picture.evaluate(img => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let transparent = 0, opaque = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        transparent += pixels[i] === 0 ? 1 : 0;
        opaque += pixels[i] === 255 ? 1 : 0;
      }
      return { transparent, opaque };
    });
    expect(alpha.transparent, id + ': transparent cutout background').toBeGreaterThan(0);
    expect(alpha.opaque, id + ': opaque illustration pixels').toBeGreaterThan(0);
  }
});

for (const [locale, unavailable, coming] of [
  ['en', 'Unavailable', 'Coming soon'],
  ['zh-TW', '尚未開放', '即將推出'],
]) {
  test(`Store detail status agrees with the selected card in ${locale}`, async ({ page }) => {
    await page.goto('/');
    if (locale !== 'en') await selectLocale(page, locale);
    await page.locator('#garage-button').click();
    await openGarageSection(page, 'store');
    await page.locator('[data-garage-store-open]').click();
    const catalog = page.locator('#garage-art-source-garage-store-readiness');
    const heading = catalog.locator('.garage-source-detail-heading span');
    await catalog.locator('[data-wave3-asset="store-box"]').click();
    await expect(heading).toHaveText(unavailable);
    await catalog.locator('[data-wave3-asset="store-star"]').click();
    await expect(heading).toHaveText(coming);
    await expect(catalog.locator('[data-store-purchase-disabled]')).toBeDisabled();
  });
}

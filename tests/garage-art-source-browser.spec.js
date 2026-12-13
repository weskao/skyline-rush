import { test, expect, openGarage, settled } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { ciTimeout } from './helpers/ci.js';

test('Garage source artwork is available at native 3x resolution with 1x CSS display without granting capabilities', async ({ page }) => {
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'store');
  const source = page.locator('#garage-art-source-garage-store-readiness');
  await expect(source).toBeVisible();
  const entry = source.locator('summary img[data-image="store-collection-summary"]');
  await expect(entry).toBeVisible();
  await expect(entry).toHaveAttribute('width', '72');
  await expect(entry).toHaveAttribute('height', '72');
  await expect(entry).toHaveJSProperty('naturalWidth', 216);
  await source.locator('summary').click();
  // The header has its own 3x entrance icon; only the six catalog cards are thumbnails.
  const entranceIcon = source.locator('summary [data-wave3-entry-icon] img');
  await expect(entranceIcon).toHaveCount(1);
  await expect(entranceIcon).toHaveJSProperty('naturalWidth', 216);
  const thumbnails = source.locator('button[data-wave3-asset] img');
  await expect(thumbnails).toHaveCount(6);
  await expect(thumbnails).toHaveCount(6);
  const first = thumbnails.first();
  await first.scrollIntoViewIfNeeded();
  await expect(first).toHaveAttribute('width', '72');
  await expect(first).toHaveAttribute('height', '72');
  await expect(first).toHaveJSProperty('naturalWidth', 216);
  await expect(source).not.toContainText(/buy now|purchase|claim reward|立即購買|立即領取/i);
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`Store 3x artwork opens its 6-image interactive gallery at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize(viewport);
    await page.goto('/');
    await openGarage(page);
    await openGarageSection(page, 'store');
    const gallery = page.locator('#garage-art-source-garage-store-readiness');
    await expect(gallery).toBeVisible();
    await expect(gallery).toHaveAttribute('data-economy-preview','art-only');
    const entry = gallery.locator('summary img[data-image="store-collection-summary"]');
    await entry.scrollIntoViewIfNeeded();
    await expect(entry).toHaveJSProperty('naturalWidth', 216);
    await expect(entry).toHaveJSProperty('naturalHeight', 216);
    const geometry = await entry.evaluate(image => {
      const box = image.getBoundingClientRect();
      return { width: box.width, height: box.height, objectFit: getComputedStyle(image).objectFit,
        contained: box.left >= 0 && box.right <= innerWidth };
    });
    expect(geometry).toEqual({width:72,height:72,objectFit:'contain',contained:true});
    await gallery.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(gallery).toHaveAttribute('open','');
    await expect(gallery.locator('[data-wave3-asset]')).toHaveCount(6);
    await gallery.getByRole('button',{name:'Collection',exact:true}).click();
    await expect(gallery.locator('[data-wave3-asset]')).toHaveCount(2);
    await gallery.locator('[data-wave3-asset="store-star"]').click();
    await expect(gallery.locator('[data-wave3-selected]')).toHaveAttribute('data-wave3-selected','store-star');
    const selectedArt = gallery.locator('[data-wave3-preview-image="store-star"] img[data-image="store-star-detail"]');
    await expect(selectedArt).toHaveAttribute('width', '72');
    await expect(selectedArt).toHaveAttribute('height', '72');
    await expect(selectedArt).toHaveJSProperty('naturalWidth', 216);
    const storeFilter = gallery.getByRole('button', { name: 'Store UI', exact: true });
    await storeFilter.click();
    await expect(storeFilter).toHaveAttribute('aria-pressed', 'true');
    await expect(gallery.locator('[data-wave3-asset]')).toHaveCount(4);
    await expect(gallery.locator('[data-wave3-selected]')).toHaveAttribute('data-wave3-selected', 'store-cart');
    const cartArt = gallery.locator('[data-wave3-preview-image="store-cart"] img[data-image="store-cart-detail"]');
    await expect(cartArt).toHaveJSProperty('naturalWidth', 216);
    const box = gallery.locator('[data-wave3-asset="store-box"]');
    await box.click({ timeout: ciTimeout(10000) });
    await expect(box).toHaveAttribute('aria-pressed', 'true');
    await expect(gallery.locator('[data-wave3-selected]')).toHaveAttribute('data-wave3-selected', 'store-box');
    await expect(gallery.getByRole('button',{name:/buy now|purchase|claim|checkout/i})).toHaveCount(0);
    await test.info().attach(`garage-store-applied-${viewport.width}x${viewport.height}.png`, {
      body: await gallery.screenshot(), contentType: 'image/png',
    });
    expect(errors).toEqual([]);
  });
}

test('Store preview summary has bilingual art fallback without granting an Economy entitlement', async ({ page }) => {
  // When the current 3x summary image fails, the localized text fallback remains.
  await page.route('**/feature-assets/collectible-ui/collection-panel@3x.webp', route => route.abort());
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'store');
  const entry = page.locator('#garage-art-source-garage-store-readiness summary');
  await expect(entry.getByRole('img',{name:'Collection art'})).toBeVisible();
  await entry.click();
  // Rewards' gallery is mounted beside Store's; count only the Store cards.
  await expect(page.locator('#garage-art-source-garage-store-readiness [data-wave3-asset]')).toHaveCount(6);
  await page.locator('#garage-close').click();
  // No balance, ownership or checkout is unlocked by displaying source artwork.
  await expect(page.locator('#garage-screen')).not.toBeVisible();
});

test('failed selected Store concept image keeps readable text and no purchase CTA', async ({ page }) => {
  await page.route('**/feature-assets/garage-store-readiness/raster/store-star@3x.webp', route => route.abort());
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'store');
  const gallery = page.locator('#garage-art-source-garage-store-readiness');
  await gallery.locator('summary').click();
  await gallery.locator('[data-wave3-asset="store-star"]').click();
  const detail = gallery.locator('[data-wave3-preview-image="store-star"]');
  await expect(detail.getByRole('img', {name: 'Featured icon'})).toBeVisible();
  await expect(gallery.locator('[data-wave3-description]')).not.toBeEmpty();
  await expect(gallery.getByRole('button', {name: /buy|checkout|claim|pay/i})).toHaveCount(0);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
  test(`safe 3x Rewards/Missions reference cards fit at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await openGarage(page);
    await openGarageSection(page, 'missions');
    const gallery = page.locator('#garage-art-source-garage-rewards-and-missions');
    await gallery.locator('summary').click();
    // 18-02 grows ::details-content from 0: a scroll taken mid-open leaves the lazy card below the fold.
    await settled(gallery);
    const cards = gallery.locator('.garage-badge-card');
    await expect(cards).toHaveCount(8);
    for (const card of await cards.all()) {
      await card.evaluate(node => node.scrollIntoView({ block: 'nearest' }));
      await expect.poll(() => card.locator('img').evaluate(img => img.naturalWidth), { message: 'lazy art decoded at 3x' }).toBe(288);
      const v = await card.evaluate(node => {
        const image = node.querySelector('img');
        const outer = node.getBoundingClientRect();
        const frame = node.querySelector('.garage-badge-art-frame').getBoundingClientRect();
        const caption = node.querySelector('figcaption').getBoundingClientRect();
        const [animation] = image.getAnimations();
        // Sample the CSS transform extremes even when the runner reaches each card at a different time.
        const offsets = animation?.effect.getKeyframes().map(keyframe => keyframe.computedOffset) ?? [0];
        animation?.pause();
        const clippedAt = offsets.filter(offset => {
          if (animation) {
            animation.currentTime = offset * animation.effect.getComputedTiming().duration;
          }
          const art = image.getBoundingClientRect();
          return art.left < frame.left || art.right > frame.right || art.top < frame.top || art.bottom > frame.bottom;
        });
        return { native: image.naturalWidth, icon: [image.offsetWidth, image.offsetHeight],
          clippedAt, labelSafe: caption.top >= frame.bottom + 4, width: outer.width, viewport: innerWidth };
      });
      expect(v.native).toBe(288);
      expect(v.icon).toEqual([96,96]);
      expect(v.clippedAt, `${await card.getAttribute('data-art')} at ${viewport.width}x${viewport.height}`).toEqual([]);
      expect(v.labelSafe).toBe(true);
      expect(v.width).toBeLessThanOrEqual(v.viewport);
    }
  });
}

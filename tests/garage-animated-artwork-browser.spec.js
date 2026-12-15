import { openGarageSection } from './helpers/garage-browser.js';
import { test, expect } from './helpers/test.js';

// Low turns the GIF artwork off (GarageArtworkImage.vue): these specs need the device's own tier.
test.use({ lowGraphics: false });

for (const pageName of ['home', 'studio']) {
  test(`Garage ${pageName} uses source-art animation without replacing live 3D`, async ({ page }) => {
    await page.goto('/');
    await page.locator('#garage-button').click();
    if (pageName === 'studio') await page.locator('#garage-studio-open').click();
    await expect(page.locator('#garage-preview #world')).toBeVisible();
    await openGarageSection(page, 'effects');
    const image = page.locator('[data-skin="thruster-basic"] .garage-vfx-art img').first();
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveAttribute('data-animation-active', 'true');
    await expect(image).toHaveAttribute('src', /garage-animated\/thruster-basic@3x\.gif$/);
    await expect(image).toHaveJSProperty('naturalWidth', 288);
    await expect(image).toHaveJSProperty('naturalHeight', 288);
    await expect(image).toHaveAttribute('data-static-src', /raster\//);
    // A badge is a native 3x WebP with a one-time in-view reveal.
    const badge = page.locator('#garage-vfx-art-badges [data-badge-art="badge-equipped"]');
    await badge.scrollIntoViewIfNeeded();
    await expect(badge.locator('img')).toHaveAttribute('data-animation-active', 'false');
    await expect(badge.locator('img')).toHaveAttribute('src', /redrawn-badges\/badge-equipped@3x\.webp$/);
    await expect(badge.locator('img')).toHaveJSProperty('naturalWidth', 216);
    await expect(badge).toHaveAttribute('data-badge-entered', '');
    await expect(badge.locator('img')).toHaveCSS('animation-name', 'garage-badge-arrive');
    await expect(badge.locator('.garage-art-sweep')).toHaveCount(0);
    await expect(badge).toHaveCSS('background-image', 'none');
    await expect(badge).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
    await expect(badge).toHaveCSS('box-shadow', 'none');
    await expect(page.locator('#garage-preview #world')).toBeVisible();
  });
}

test('badge particles play once and honor motion, contrast and effects preferences', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'none' });
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'effects');
  const badge = page.locator('#garage-vfx-art-badges [data-badge-art="badge-equipped"]');
  await badge.scrollIntoViewIfNeeded();
  await expect(badge).toHaveAttribute('data-badge-entered', '');
  const frame = badge.locator('.garage-badge-art-frame');
  const particleStyle = () => frame.evaluate(el => {
    const styles = getComputedStyle(el, '::after');
    return { animation: styles.animationName, count: styles.animationIterationCount, pointer: styles.pointerEvents };
  });
  expect(await particleStyle()).toEqual({ animation: 'garage-badge-sparks', count: '1', pointer: 'none' });
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'none' });
  expect((await particleStyle()).animation).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'active' });
  expect((await particleStyle()).animation).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'none' });
  await page.evaluate(() => document.body.classList.add('vfx-comfort'));
  expect((await particleStyle()).animation).toBe('none');
  await page.evaluate(() => {
    document.body.classList.remove('vfx-comfort');
    document.body.dataset.vfxEnabled = 'false';
  });
  expect((await particleStyle()).animation).toBe('none');
  await expect(badge.locator('img')).toHaveJSProperty('naturalWidth', 216);
});

test('Garage store concepts animate each original gift box while retaining original fallback', async ({ page }) => {
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'store');
  const source = page.locator('#garage-art-source-garage-store-readiness');
  await source.locator('summary').click();
  const box = source.locator('[data-wave3-asset="store-box"] img');
  await box.scrollIntoViewIfNeeded();
  await expect(box).toHaveAttribute('data-animation-active', 'true');
  await expect(box).toHaveAttribute('src', /garage-animated\/store-box@3x\.gif$/);
  await expect(box).toHaveJSProperty('naturalWidth', 216);
  await expect(box).toHaveAttribute('data-static-src', /garage-store-readiness\/raster\/store-box@3x\.webp$/);
});

test('reduced-motion displays untouched original static assets, never animating GIF', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'effects');
  const icon = page.locator('[data-skin="thruster-basic"] .garage-vfx-art img');
  await icon.scrollIntoViewIfNeeded();
  await expect(icon).toHaveAttribute('data-animation-active', 'false');
  await expect(icon).toHaveAttribute('src', /raster\/thruster-basic@3x\.webp$/);
  await expect(icon).toHaveJSProperty('naturalWidth', 288);
});

test('failed GIF falls back to source WebP without changing equipped state', async ({ page }) => {
  await page.route('**/garage-animated/thruster-ion@3x.gif', route => route.abort());
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'effects');
  const skin = page.locator('[data-skin="thruster-ion"]');
  const icon = skin.locator('.garage-vfx-art img');
  await icon.scrollIntoViewIfNeeded();
  await expect(icon).toHaveAttribute('data-animation-active', 'false');
  await expect(icon).toHaveAttribute('src', /raster\/thruster-ion@3x\.webp$/);
  await expect(skin).toHaveAttribute('data-owned', 'false');
});

test('25 part-motion cards keep their GIFs; 11 redrawn badges use scoped motion and 3 Store tiles keep one sweep', async ({ page }) => {
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'store');
  await page.locator('#garage-art-source-garage-store-readiness summary').click();
  const readCards = async () => {
    const skin = await page.locator('#garage-vfx-catalog [data-skin]:not([data-skin^="drift-trail-"])').evaluateAll(cards =>
      cards.map(card => ({ id: card.dataset.skin, src: card.querySelector('img')?.dataset.animatedSrc,
        sweep: card.querySelector('.garage-art-sweep') && getComputedStyle(card.querySelector('.garage-art-sweep'), '::after').animationDuration })));
    const badges = await page.locator('#garage-vfx-art-badges [data-badge-art]').evaluateAll(cards =>
      cards.map(card => ({ id: card.dataset.badgeArt, src: card.querySelector('img')?.dataset.animatedSrc,
        sweep: card.querySelector('.garage-art-sweep') && getComputedStyle(card.querySelector('.garage-art-sweep'), '::after').animationDuration })));
    const store = await page.locator('#garage-art-source-garage-store-readiness [data-wave3-asset]').evaluateAll(cards =>
      cards.map(card => ({ id: card.dataset.wave3Asset, src: card.querySelector('img')?.dataset.animatedSrc,
        sweep: card.querySelector('.garage-art-sweep') && getComputedStyle(card.querySelector('.garage-art-sweep'), '::after').animationDuration })));
    expect([skin.length, badges.length, store.length]).toEqual([22, 11, 6]);
    const combined = [...skin, ...badges, ...store];
    expect(new Set(combined.map(item => item.id)).size).toBe(39);
    const swept = /^store-(cart|star|tag)$/;
    for (const item of combined) {
      if (/^(badge-|rarity-)/.test(item.id)) {
        expect(item.src, 'redrawn badges do not request a GIF').toBeUndefined();
        expect(item.sweep, 'redrawn badges do not sweep').toBeNull();
      } else if (swept.test(item.id)) {
        expect(item.src, `${item.id} is a CSS sweep, not a GIF`).toBeUndefined();
        expect(item.sweep, `${item.id} sweep cycle`).toBe('6.8s');
      } else {
        expect(item.src, `Missing independent original-art motion for ${item.id}`)
          .toMatch(new RegExp(`garage-animated/${item.id}@3x\\.gif$`));
      }
    }
    expect(combined.filter(item => item.src).length).toBe(25);
  };
  await readCards();
  await openGarageSection(page, 'cars');
  await page.locator('#garage-studio-open').click();
  await expect(page.locator('#garage-preview #world')).toBeVisible();
  await openGarageSection(page, 'store');
  await readCards();
});

test('VFX Off and Low use the static original art; returning to High resumes only the GIF', async ({ page }) => {
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'effects');
  const skin = page.locator('[data-skin="thruster-basic"]');
  const icon = skin.locator('.garage-vfx-art img');
  await icon.scrollIntoViewIfNeeded();
  const owned = await skin.getAttribute('data-owned');
  await expect(icon).toHaveAttribute('data-animation-active', 'true');
  await page.evaluate(() => { document.body.dataset.vfxEnabled = 'false'; });
  await expect(icon).toHaveAttribute('data-animation-active', 'false');
  await expect(icon).toHaveAttribute('src', /raster\/thruster-basic@3x\.webp$/);
  await page.evaluate(() => {
    document.body.dataset.vfxEnabled = 'true';
    document.body.dataset.vfxQuality = 'low';
  });
  await expect(icon).toHaveAttribute('data-animation-active', 'false');
  await page.evaluate(() => { document.body.dataset.vfxQuality = 'high'; });
  await expect(icon).toHaveAttribute('data-animation-active', 'true');
  await expect(skin).toHaveAttribute('data-owned', owned ?? 'false');
});

import { test, expect, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { expectVfxOfferArtwork } from './helpers/garage-vfx-offer-layout.js';
import { selectLocale } from './helpers/locale-browser.js';
import { ciTimeout } from './helpers/ci.js';

function uncenteredEquippedRows(rows) {
  return rows.filter(status => {
    const row = status.getBoundingClientRect();
    const [mark, label] = Array.from(status.children, child => child.getBoundingClientRect());
    const contentCenter = (Math.min(mark.left, label.left) + Math.max(mark.right, label.right)) / 2;
    return !mark.width || !label.width || Math.abs(contentCenter - (row.left + row.right) / 2) > 1;
  }).map(status => status.id);
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`Garage VFX catalog is bilingual and preserves PAINTS on ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.locator('#garage-button').click();
    await page.locator('#garage-studio-open').click();
    await openGarageSection(page, 'effects');
    const catalog = page.locator('#garage-vfx-catalog');
    await expect(catalog).toBeVisible();
    await expect(catalog).toHaveAttribute('data-preview-contract', 'live-shared-aero');
    const cards = catalog.locator('[data-skin]');
    await expect(cards).toHaveCount(28);
    await expect(cards.locator('button.garage-skin-preview-hitarea')).toHaveCount(28);
    await expect(cards.filter({ has: page.locator('.garage-skin-equipped') })).toHaveCount(5);
    // A static Equipped indicator is linked to Preview, never an extra tab stop.
    const invalidCards = await cards.evaluateAll(items => items.flatMap(card => {
      const preview = card.querySelector('button.garage-skin-preview-hitarea');
      const action = card.querySelector('.garage-vfx-actions button.garage-skin-action');
      const status = card.querySelector('.garage-vfx-actions .garage-skin-equipped');
      const buttons = card.querySelectorAll('button').length;
      const hasPreview = preview?.getAttribute('aria-label')?.startsWith('Preview ')
        && ['true', 'false'].includes(preview.getAttribute('aria-pressed'));
      if (!hasPreview) return [card.dataset.skin + ': missing native Preview'];
      if (card.dataset.state === 'equipped') {
        const described = status?.id && preview.getAttribute('aria-describedby') === status.id;
        const isStatic = status?.tabIndex === -1 && !status.hasAttribute('tabindex')
          && !status.querySelector('button, a, [tabindex], [role="button"]');
        return buttons === 1 && !action && described && isStatic && /Equipped/.test(status.textContent)
          ? [] : [card.dataset.skin + ': incorrect Equipped status'];
      }
      return buttons === 2 && action && !status && !preview.contains(action)
        ? [] : [card.dataset.skin + ': missing separate Equip/Try action'];
    }));
    expect(invalidCards).toEqual([]);
    expect(await cards.locator('.garage-skin-equipped').evaluateAll(uncenteredEquippedRows)).toEqual([]);
    await expect(page.locator('[data-paint="pearl"]')).toHaveAttribute('data-state', 'equipped');
    await expect(page.locator('#garage-preview #world')).toBeVisible();
    const screenshot = await page.screenshot();
    await test.info().attach(`garage-skins-phaseb-${viewport.width}x${viewport.height}.png`, { body: screenshot, contentType: 'image/png' });
  });
}

test.describe('animated artwork', () => {
  test.use({ lowGraphics: false }); // Low keeps the static art (GarageArtworkImage.vue)
test('selected artwork animates at original 3x dimensions while retaining WebP fallback', async ({ page }) => {
  await page.goto('/');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await openGarageSection(page, 'effects');
  const ion = page.locator('[data-skin="thruster-ion"] .garage-vfx-art img');
  await ion.scrollIntoViewIfNeeded();
  await expect(ion).toHaveAttribute('data-static-src', /raster\/thruster-ion@3x\.webp$/);
  await expect(ion).toHaveAttribute('src', /garage-animated\/thruster-ion@3x\.gif$/);
  await expect(ion).toHaveAttribute('width', '96');
  await expect(ion).toHaveAttribute('height', '96');
  await expect(ion).toBeVisible();
  // The GIF swap loads asynchronously; a one-shot read can see the unloaded image (0 x 0).
  await expect.poll(() => ion.evaluate(img => ({ width: img.naturalWidth, height: img.naturalHeight })))
    .toEqual({ width: 288, height: 288 });
});
});

test('Comfort uses static NITRO card art on High while the same card animates in standard mode', async ({ page }) => {
  await page.addInitScript(() => {
    const comfortable = new URL(location.href).searchParams.has('test-comfort');
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'high', comfortable }));
    localStorage.setItem('skyline-rush-music', 'off');
  });
  const trail = page.locator('[data-skin="nitro-trail-gold"] .garage-vfx-art img');
  for (const url of ['/', '/?test-comfort']) {
    await page.goto(url);
    await openGarage(page);
    await openGarageSection(page, 'effects');
    await trail.scrollIntoViewIfNeeded();
    await expect(trail).toBeInViewport();
    await trail.evaluate(img => new Promise(resolve => {
      const observer = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) {
          observer.disconnect();
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        }
      });
      observer.observe(img);
    }));
    await expect(trail).toHaveAttribute('data-animation-active', String(url === '/'));
  }
});

test('unavailable GIF and original WebP fall back to category SVG, without granting ownership', async ({ page }) => {
  await page.route('**/feature-assets/garage-animated/thruster-ion@3x.gif', route => route.abort());
  await page.route('**/feature-assets/garage-vfx-skins/raster/thruster-ion@3x.webp', route => route.abort());
  await page.goto('/');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await openGarageSection(page, 'effects');
  const ion = page.locator('[data-skin="thruster-ion"]');
  await ion.scrollIntoViewIfNeeded(); // lazy art loads (and can fail) only once scrolled in
  await expect(ion.locator('.garage-vfx-art img')).toHaveAttribute('src', /thruster\.svg$/);
  await expect(ion).toHaveAttribute('data-state', 'trial');
  await expect(page.locator('#garage-equip')).toBeDisabled();
});

test('missing GIF, WebP and SVG shows accessible text fallback without unlocking a skin', async ({ page }) => {
  await page.route('**/feature-assets/garage-animated/thruster-ion@3x.gif', route => route.abort());
  await page.route('**/feature-assets/garage-vfx-skins/raster/thruster-ion@3x.webp', route => route.abort());
  await page.route('**/feature-assets/garage-vfx-skins/thruster.svg', route => route.abort());
  await page.goto('/');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await openGarageSection(page, 'effects');
  const ion = page.locator('[data-skin="thruster-ion"]');
  await ion.scrollIntoViewIfNeeded(); // lazy art loads (and can fail) only once scrolled in
  await expect(ion.locator('.garage-vfx-fallback')).toBeVisible();
  await expect(ion).toHaveAttribute('data-state', 'trial');
  await expect(page.locator('#garage-equip')).toBeDisabled();
});

test('skins catalog copies switch between English and Traditional Chinese', async ({ page }) => {
  await page.goto('/');
  await selectLocale(page, 'zh-TW');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await openGarageSection(page, 'effects');
  await expect(page.locator('#garage-vfx-catalog-heading')).toHaveText('外觀特效收藏');
  await expect(page.locator('[data-skin="thruster-ion"]')).toContainText('離子推進器');
  await expect(page.locator('[data-skin="thruster-basic"] .garage-skin-equipped')).toContainText('已裝備');
  await expect(page.locator('[data-skin="thruster-basic"]').getByRole('button', { name: /^預覽/ }))
    .toHaveAccessibleDescription(/已裝備/);
  const stardust = page.locator('[data-skin="drift-trail-stardust"]');
  await expect(stardust).toContainText('星雲微塵');
  await stardust.locator('button.garage-skin-action').click();
  const equipped = stardust.locator('.garage-skin-equipped');
  await expect(equipped).toContainText('已裝備');
  await expect(equipped.locator('.garage-skin-equipped-mark')).toHaveText('✓');
  expect(await equipped.evaluateAll(uncenteredEquippedRows)).toEqual([]);
  await page.locator('#garage-close').click();
  await selectLocale(page, 'en');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await openGarageSection(page, 'effects');
  await expect(page.locator('#garage-vfx-catalog-heading')).toHaveText('VFX collection');
  await expect(page.locator('[data-skin="thruster-ion"]')).toContainText('Ion thruster');
});

test('eleven original 3x badge/rarity artworks appear in a non-entitlement showcase', async ({ page }) => {
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'effects');
  const gallery = page.locator('#garage-vfx-art-badges');
  await expect(gallery).toBeVisible();
  await expect(gallery.locator('img')).toHaveCount(11);
  const first = gallery.locator('img').first();
  await first.scrollIntoViewIfNeeded();
  await expect(first).toHaveAttribute('width', '72');
  await expect(first).toHaveAttribute('height', '72');
  await expect(first).toHaveJSProperty('naturalWidth', 216);
  await expect(gallery).toContainText(/reference|參考|style|樣式/i);
  await expect(page.locator('#garage-vfx-catalog')).not.toContainText(/buy now|立即購買/i);
});

test('badge reference art falls back to visible accessible label if the 3x image fails', async ({ page }) => {
  await page.route('**/feature-assets/garage-vfx-skins/redrawn-badges/badge-equipped@3x.webp', route => route.abort());
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'effects');
  const card = page.locator('#garage-vfx-art-badges figure').first();
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('img')).toHaveCount(0);
  // The fallback must be readable and agree with its accessible name, not leak an internal asset ID.
  await expect(card.locator('[role="img"]')).toHaveText('Equipped badge');
  await expect(card.locator('[role="img"]')).toHaveAttribute('aria-label', 'Equipped badge');
  await expect(card.locator('figcaption')).toHaveText('Equipped badge');
});

test('failed badge artwork remains accessible and localized in Traditional Chinese', async ({ page }) => {
  await page.route('**/feature-assets/garage-vfx-skins/redrawn-badges/badge-equipped@3x.webp', route => route.abort());
  await page.goto('/');
  await selectLocale(page, 'zh-TW');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'effects');
  const card = page.locator('#garage-vfx-art-badges figure').first();
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('img')).toHaveCount(0);
  await expect(card.locator('[role="img"]')).toHaveText('已裝備徽章');
  await expect(card.locator('[role="img"]')).toHaveAttribute('aria-label', '已裝備徽章');
  await expect(card.locator('figcaption')).toHaveText('已裝備徽章');
});

// Artwork pixels do not depend on the viewport; the eleven-badge test below keeps all three layouts.
for (const viewport of [{ width: 390, height: 844 }]) {
  test(`restored Equipped/Favorite/Limited badge artwork has full symmetric alpha silhouettes and separate readable labels at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await openGarage(page);
    await openGarageSection(page, 'effects');
    const badges = page.locator('#garage-vfx-art-badges');
    const names = ['badge-equipped', 'badge-favorite', 'badge-limited'];
    for (const id of names) {
      const tile = badges.locator(`figure[data-badge-art="${id}"]`);
      await tile.scrollIntoViewIfNeeded();
      await expect(tile).toBeVisible();
      await expect(tile).toHaveAttribute('data-artwork-restored', 'true');
      const img = tile.locator('img');
      await expect(img).toHaveAttribute('width', '72');
      await expect(img).toHaveAttribute('height', '72');
      await expect(img).toHaveAttribute('data-static-src', new RegExp(`${id}@3x\\.webp$`));
      const result = await tile.evaluate(async figure => {
        const displayed = figure.querySelector('img');
        // Read the transparent source rather than a transformed rendered frame.
        const image = new Image();
        image.src = displayed.dataset.staticSrc;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let minX = canvas.width, minY = canvas.height, maxX = -1, maxY = -1;
        for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
          if (pixels[(y * canvas.width + x) * 4 + 3] <= 16) continue;
          minX = Math.min(minX, x); minY = Math.min(minY, y);
          maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
        }
        const imageBox = displayed.getBoundingClientRect();
        const frame = figure.querySelector('.garage-badge-art-frame')?.getBoundingClientRect();
        const caption = figure.querySelector('figcaption')?.getBoundingClientRect();
        return {
          size: [canvas.width, canvas.height], minX, minY, maxX, maxY,
          frameSize: frame ? [frame.width, frame.height] : [],
          insetLeft: frame ? imageBox.left - frame.left : -1,
          insetRight: frame ? frame.right - imageBox.right : -1,
          captionGap: frame && caption ? caption.top - frame.bottom : -1,
        };
      });
      expect(result.size).toEqual([216, 216]); // original 3× image pixels
      expect(result.minX).toBeGreaterThanOrEqual(10);
      expect(result.minY).toBeGreaterThanOrEqual(10);
      expect(result.maxX).toBeLessThanOrEqual(205);
      expect(result.maxY).toBeLessThanOrEqual(205);
      expect(Math.abs(result.minX - (215 - result.maxX))).toBeLessThanOrEqual(8);
      expect(Math.abs(result.minY - (215 - result.maxY))).toBeLessThanOrEqual(8);
      expect(result.frameSize).toEqual([88, 88]); // 72px badge within 8px safe space
      expect(result.insetLeft).toBeGreaterThanOrEqual(7);
      expect(result.insetRight).toBeGreaterThanOrEqual(7);
      expect(result.captionGap).toBeGreaterThanOrEqual(4);
      await test.info().attach(`${id}-safe-3x-${viewport.width}x${viewport.height}.png`, {
        body: await tile.screenshot(), contentType: 'image/png',
      });
    }
  });
}


for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
  test(`all eleven badges use an unboxed responsive shelf with static 3x art and captions at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    test.setTimeout(ciTimeout(75_000));
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await openGarage(page);
    await openGarageSection(page, 'effects');
    const tiles = page.locator('#garage-vfx-art-badges .garage-badge-card');
    await expect(tiles).toHaveCount(11);
    const colors = [];
    for (const tile of await tiles.all()) {
      await tile.scrollIntoViewIfNeeded();
      // Lazy art loads once scrolled in; poll the size, never decode() a pending src (browser-test-stability.md).
      // These are native static WebPs with transient CSS motion, not GIF swaps.
      await expect.poll(() => tile.locator('img').evaluate(img => [img.dataset.animationActive, img.naturalWidth, img.naturalHeight]), { message: 'badge 3x art decoded, no GIF' }).toEqual(['false', 216, 216]);
      const info = await tile.evaluate(figure => {
        const img = figure.querySelector('img');
        const frame = figure.querySelector('.garage-badge-art-frame');
        const caption = figure.querySelector('figcaption');
        const a = img.getBoundingClientRect(), b = frame.getBoundingClientRect(), c = caption.getBoundingClientRect();
        const css = getComputedStyle(figure);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 216;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const pixels = ctx.getImageData(0, 0, 216, 216).data;
        let pixelsInArt = 0, margin = 216;
        for (let y = 0; y < 216; y++) for (let x = 0; x < 216; x++) {
          if (pixels[(y * 216 + x) * 4 + 3] <= 16) continue;
          pixelsInArt++;
          margin = Math.min(margin, x, y, 215 - x, 215 - y);
        }
        const frameCss = getComputedStyle(frame);
        return { pixelsInArt, margin, animation: getComputedStyle(img).animationName, hue: css.getPropertyValue('--badge-hue').trim(),
          backgrounds: [css.backgroundImage, frameCss.backgroundImage], cardShadow: css.boxShadow,
          reveal: getComputedStyle(frame, '::after').animationName,
          native: [img.naturalWidth,img.naturalHeight], cssSize: [a.width,a.height],
          frame: [b.width,b.height], imageInside: a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom,
          captionBelow: c.top >= b.bottom + 4, caption: caption.textContent.trim(), alt: img.alt.trim(),
          widthWithinViewport: b.left >= 0 && Math.max(b.right, c.right) <= innerWidth };
      });
      expect(info.pixelsInArt).toBeGreaterThan(3000);
      expect(info.margin).toBeGreaterThanOrEqual(20);
      expect(info.animation).toBe('none');
      expect(info.native).toEqual([216,216]);
      expect(info.cssSize).toEqual([72,72]);
      expect(info.frame).toEqual([88,88]);
      expect(info.imageInside).toBe(true);
      expect(info.captionBelow).toBe(true);
      expect(info.widthWithinViewport).toBe(true);
      expect(info.backgrounds).toEqual(['none', 'none']);
      expect(info.cardShadow).toBe('none');
      expect(info.reveal).toBe('none');
      expect(info.caption).not.toBe('');
      expect(info.alt).toBe(info.caption);
      expect(info.hue).toMatch(/^\d+$/);
      colors.push(info.hue);
    }
    expect(new Set(colors).size).toBeGreaterThanOrEqual(3);
    const accents = await Promise.all(['badge-equipped','badge-favorite','badge-limited'].map(async id =>
      page.locator(`#garage-vfx-art-badges [data-badge-art="${id}"]`).getAttribute('data-badge-tone')));
    expect(accents).toEqual(['cyan','magenta','gold']);
  });
}

// Entire card acts as the non-persistent Preview control; only Equip/Try is a visible action.
for (const viewport of [{width:1440,height:900},{width:390,height:844},{width:844,height:390}]) {
  test(`Garage collection cards preview on full surface with keyboard and show game-like hover at ${viewport.width}x${viewport.height}`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.locator('#garage-button').click();
    for (const [id,category] of [['thruster-void','thruster'],['airflow-vortex','airflow'],['nitro-trail-gold','nitro-trail'],['launch-flare-ring','launch-flare']]) {
      await openGarageSection(page, 'effects');
      const card=page.locator(`#garage-vfx-catalog [data-skin="${id}"]`);
      await card.scrollIntoViewIfNeeded();
      await expect(card.locator('.garage-vfx-actions button')).toHaveCount(1);
      await expect(card.locator('.garage-skin-action')).toBeEnabled();
      const preview=card.getByRole('button',{name:/preview|預覽/i});
      await expect(preview).toHaveAttribute('aria-pressed','false');
      await card.locator('.garage-vfx-art').click();
      await expect(card).toHaveAttribute('data-preview-active','true');
      await expect(page.locator('#garage-preview')).toHaveAttribute(`data-skin-preview-${category}`,id);
      await expect(preview).toHaveAttribute('aria-pressed','true');
      await expect(card.locator('.garage-vfx-actions button')).not.toHaveText(/preview|預覽/i);
      const hue=await card.evaluate(el=>getComputedStyle(el).getPropertyValue('--card-hue').trim());
      expect(hue).toMatch(/^\d+$/);
    }
    const ion=page.locator('#garage-vfx-catalog [data-skin="thruster-ion"]');
    await ion.getByRole('button',{name:/preview|預覽/i}).focus();
    await page.keyboard.press('Enter');
    await expect(ion).toHaveAttribute('data-preview-active','true');
    const equippedBefore=await page.locator('#garage-preview').getAttribute('data-skin-equipped-thruster');
    await expect(ion.locator('.garage-vfx-actions button')).toBeEnabled();
    await ion.locator('.garage-vfx-actions button').click();
    await expect(page.locator('#garage-preview')).toHaveAttribute('data-skin-equipped-thruster','thruster-ion');
    expect(equippedBefore).toBe('thruster-basic');
    await expect(page.locator('#garage-preview')).toHaveAttribute('data-skin-preview-thruster','thruster-ion');
    await test.info().attach(`garage-collection-ux-${viewport.width}x${viewport.height}.png`,{
      body:await page.locator('#garage-vfx-catalog').screenshot(),contentType:'image/png'
    });
  });
}


test('paint swatch card keeps full-surface Preview and one shared game-like action style', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'paints');
  const paint=page.locator('#garage-screen [data-paint="cobalt"]');
  await expect(paint).toHaveAttribute('type','button');
  await paint.focus();
  await page.keyboard.press('Enter');
  await expect(paint).toHaveAttribute('aria-pressed','true');
  const before=await paint.evaluate(el=>({border:getComputedStyle(el).borderRadius,background:getComputedStyle(el).backgroundImage}));
  expect(before.background).toContain('gradient');
  await paint.hover();
  const onHover=await paint.evaluate(el=>({shadow:getComputedStyle(el).boxShadow,transform:getComputedStyle(el).transform}));
  expect(onHover.shadow).not.toBe('none');
  await expect(page.locator('#garage-equip')).toBeVisible();
  await expect(page.locator('#garage-restore-default')).toHaveCount(1);
});

// A click lights the whole card the same way in every category: no frame or dimmed box around part of it.
test('clicking a skin card lights the whole card the same way in every category', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await openGarage(page);
  const looks = [];
  for (const id of ['thruster-void', 'airflow-vortex', 'nitro-trail-red', 'launch-flare-red']) {
    await openGarageSection(page, 'effects');
    const card = page.locator(`#garage-vfx-catalog [data-skin="${id}"]`), hit = card.locator('.garage-skin-preview-hitarea');
    await card.scrollIntoViewIfNeeded();
    const idle = await card.evaluate(el => getComputedStyle(el).boxShadow);
    const box = await card.locator('.garage-vfx-art').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
    const pressed = await hit.evaluate(el => ({ filter: getComputedStyle(el).filter, card: getComputedStyle(el.parentElement).filter }));
    await page.mouse.up(); await page.mouse.move(0, 0);
    await expect(card).toHaveAttribute('data-preview-active', 'true');
    await expect(card).toHaveCSS('animation-name', 'garage-select-pop');
    await expect(hit).toHaveCSS('animation-name', 'none');
    await card.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
    const lit = await card.evaluate(el => {
      const cs = getComputedStyle(el), hit = getComputedStyle(el.querySelector('.garage-skin-preview-hitarea'));
      return { shadow: cs.boxShadow, border: cs.borderTopColor, outline: hit.outlineStyle, hitShadow: hit.boxShadow };
    });
    expect(pressed.filter, `${id}: press does not dim a box inside the card`).toBe('none');
    expect(pressed.card, `${id}: press feedback covers the whole card`).not.toBe('none');
    expect(lit.shadow, `${id}: the selected card glows`).not.toBe(idle);
    expect([lit.outline, lit.hitShadow], `${id}: no extra frame inside the card`).toEqual(['none', 'none']);
    looks.push(lit.shadow.replace(/rgba?\([^)]*\)/g, 'c'));
  }
  expect(new Set(looks).size, 'one selected look for every category').toBe(1);
});

// Original collage cutouts could have internal truncation despite having transparent outer pixels.
// These eight artworks were re-authored at native 216×216, not enlarged from cutouts.
for (const viewport of [{ width: 390, height: 844 }]) { // pixels only: one viewport
  test(`all eight regenerated badge/rarity WebPs show complete native 3x silhouettes at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    test.setTimeout(ciTimeout(85_000));
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await openGarage(page);
    await openGarageSection(page, 'effects');
    const ids = ['badge-locked', 'badge-new', 'badge-trial', 'rarity-common', 'rarity-rare',
      'rarity-epic', 'rarity-legendary', 'rarity-mythic'];
    for (const id of ids) {
      const tile = page.locator(`#garage-vfx-art-badges [data-badge-art="${id}"]`);
      await tile.scrollIntoViewIfNeeded();
      await expect(tile).toHaveAttribute('data-artwork-restored', 'true');
      const image = tile.locator('img');
      await expect(image).toHaveAttribute('data-static-src', new RegExp(`${id}@3x\\.webp$`));
      await expect(image).toHaveAttribute('data-animation-active', 'false');
      await expect(tile.locator('.garage-art-sweep')).toHaveCount(0);
      await expect(image).toHaveJSProperty('naturalWidth', 216); // lazy src loaded before decode()
      const result = await tile.evaluate(async figure => {
        const img = figure.querySelector('img');
        await img.decode();
        const original = img;
        const canvas = document.createElement('canvas');
        canvas.width = original.naturalWidth;
        canvas.height = original.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(original, 0, 0);
        const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const bounds = { minX: canvas.width, minY: canvas.height, maxX: -1, maxY: -1 };
        for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
          if (rgba[(y * canvas.width + x) * 4 + 3] <= 16) continue;
          bounds.minX = Math.min(bounds.minX, x);
          bounds.minY = Math.min(bounds.minY, y);
          bounds.maxX = Math.max(bounds.maxX, x);
          bounds.maxY = Math.max(bounds.maxY, y);
        }
        const frame = figure.querySelector('.garage-badge-art-frame').getBoundingClientRect();
        const picture = img.getBoundingClientRect();
        const caption = figure.querySelector('figcaption').getBoundingClientRect();
        return { natural: [canvas.width, canvas.height], css: [picture.width, picture.height],
          frame: [frame.width, frame.height],
          safeMargins: [bounds.minX, bounds.minY, canvas.width - 1 - bounds.maxX, canvas.height - 1 - bounds.maxY],
          contained: picture.left >= frame.left && picture.top >= frame.top && picture.right <= frame.right && picture.bottom <= frame.bottom,
          captionClear: caption.top >= frame.bottom + 4 };
      });
      expect(result.natural).toEqual([216, 216]);
      expect(result.css).toEqual([72, 72]);
      expect(result.frame).toEqual([88, 88]);
      expect(Math.min(...result.safeMargins), id).toBeGreaterThanOrEqual(12);
      expect(result.contained).toBe(true);
      expect(result.captionClear).toBe(true);
    }
  });
}

// Compact cards: fewer rows to scroll, but the art fits up to its native 96px display size and Equip/Try keeps a 44px touch target.
// Period challenge cards are two-line quest rows. Checked from a 320px phone to desktop, both orientations.
const COMPACT_VIEWPORTS = [[320, 568], [360, 740], [390, 844], [430, 932], [768, 1024], [844, 390], [1024, 768], [1440, 900]];
const measureCards = cards => cards.evaluateAll(els => {
  const grid = els[0].parentElement;
  const list = grid.getBoundingClientRect(), boxes = els.map(el => el.getBoundingClientRect());
  return { listWidth: list.width, gap: parseFloat(getComputedStyle(grid).columnGap),
    count: boxes.length, perRow: boxes.filter(b => Math.round(b.top) === Math.round(boxes[0].top)).length,
    tallest: Math.max(...boxes.map(b => b.height)),
    inside: boxes.every(b => b.left >= list.left - 1 && b.right <= list.right + 1),
    unclipped: els.every(el => el.scrollWidth <= el.clientWidth) };
});
for (const [width, height] of COMPACT_VIEWPORTS) {
  test(`skin and period cards stay compact, unclipped and touchable at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await openGarage(page);
    await openGarageSection(page, 'effects');
    const skins = page.locator('#garage-vfx-catalog [data-skin^="launch-flare-"]');
    await skins.first().scrollIntoViewIfNeeded();
    const skin = await measureCards(skins);
    // The standard item intentionally uses category SVG art. The Blue Flare ships a real
    // native 3x WebP. Exercise both and require the raster variant never to fall back.
    const standard = skins.filter({ has: page.getByRole('button', { name: 'Preview Standard launch flare', exact: true }) }).locator('.garage-vfx-art img');
    await expect(standard).toHaveAttribute('src', /\/garage-vfx-skins\/launch-flare\.svg$/);
    await expectVfxOfferArtwork(standard);
    const blue = skins.filter({ has: page.getByRole('button', { name: 'Preview Blue flare', exact: true }) }).locator('.garage-vfx-art img');
    await blue.scrollIntoViewIfNeeded();
    await expect(blue).toHaveAttribute('src', /\/raster\/flare-blue@3x\.webp$/);
    await expect(blue).toHaveJSProperty('naturalWidth', 288);
    await expect(blue).toHaveJSProperty('naturalHeight', 288);
    await expectVfxOfferArtwork(blue);
    const action = await skins.locator('.garage-skin-action:enabled').first().evaluate(el => el.getBoundingClientRect().toJSON());
    expect(action.height, 'Equip/Try touch height').toBeGreaterThanOrEqual(44);
    expect(action.width, 'Equip/Try touch width').toBeGreaterThanOrEqual(88);
    expect(skin.tallest, 'skin card height').toBeLessThanOrEqual(240);
    // Keep the compact track count while the artwork scales inside each card.
    const minimum = width <= 430 || (width > height && height <= 500) ? 96 : 112;
    const columns = Math.max(1, Math.floor((skin.listWidth + skin.gap) / (minimum + skin.gap)));
    expect(skin.perRow, 'catalog fills all available columns at its compact minimum').toBe(Math.min(skin.count, columns));
    expect([skin.inside, skin.unclipped], 'skin cards fit their list').toEqual([true, true]);
    await openGarageSection(page, 'missions');
    const periods = page.locator('.garage-mission-board .garage-period-card');
    await periods.first().scrollIntoViewIfNeeded();
    const period = await measureCards(periods);
    // Three rows: title | count, bar | status, reward chips. 72 only held while the reward was drawn over row 1
    // (tests/garage-period-card-layout-browser.spec.js); 86 is a two-line title plus the reward row.
    expect(period.tallest, 'period card height').toBeLessThanOrEqual(90);
    expect(period.perRow, 'period cards per row').toBeGreaterThanOrEqual(period.listWidth >= 307 ? 2 : 1);
    expect([period.inside, period.unclipped], 'period cards fit their grid').toEqual([true, true]);
  });
}

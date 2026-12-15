import { expect, gotoHome, openGarage, test } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { GARAGE_DEVICES } from './helpers/garage-device-matrix.js';

const fold = GARAGE_DEVICES.find(device => device.id === 'foldable-vertical-hinge-884x720');
const screens = [
  { id: 'desktop', width: 1440, height: 900, locale: 'en-US' },
  { id: 'narrow', width: 320, height: 740, locale: 'en-US', touch: true, compact: true },
  { id: 'portrait', width: 390, height: 844, locale: 'zh-TW', touch: true, compact: true },
  { id: 'tablet', width: 820, height: 1180, locale: 'en-US', touch: true },
  { id: 'landscape', width: 844, height: 390, locale: 'en-US', touch: true },
  { ...fold, id: 'fold', locale: 'zh-TW', compact: true },
];

async function checkArt(art) {
  const img = art.locator('img');
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
  const fit = await art.evaluate(el => {
    const image = el.querySelector('img');
    const box = image.getBoundingClientRect(), well = el.getBoundingClientRect();
    return { fit: getComputedStyle(image).objectFit, width: box.width / well.width, height: box.height / well.height,
      x: Math.abs(box.x + box.width / 2 - well.x - well.width / 2),
      y: Math.abs(box.y + box.height / 2 - well.y - well.height / 2) };
  });
  expect(fit.fit).toBe('contain');
  expect(fit.width).toBeGreaterThanOrEqual(.90);
  expect(fit.height).toBeGreaterThanOrEqual(.90);
  expect(fit.x).toBeLessThanOrEqual(1);
  expect(fit.y).toBeLessThanOrEqual(1);
}

for (const screen of screens) {
  test.describe(screen.id, () => {
    test.use({ viewport: { width: screen.width, height: screen.height }, locale: screen.locale,
      hasTouch: !!screen.touch, reducedMotion: 'reduce',
      ...(process.env.SHOP_ALIGNMENT_CAPTURE && screen.id === 'portrait' ? { deviceScaleFactor: 1 } : {}),
    });
    test('Trial Shop centers the offer and fills the artwork well without cropping', async ({ page }, info) => {
      test.setTimeout(ciTimeout(65_000));
      if (screen.segments) await page.addInitScript(segments => Object.defineProperty(window, 'viewport', { value: { segments } }), screen.segments);
      await gotoHome(page);
      await openGarage(page);
      await openGarageSection(page, 'store');
      const shop = page.locator('.wave3-demo-store');
      await shop.locator('[data-demo-filter="thruster"]').click();
      const offer = shop.locator('[data-demo-id="thruster-ion"]');
      await expect(offer).toBeVisible();
      const offsets = await offer.evaluate(el => {
        const b = el.getBoundingClientRect();
        return ['.garage-skin-card-name', '.demo-state', '.demo-price'].map(sel => {
          const target = el.querySelector(sel), box = target.getBoundingClientRect();
          return { centered: Math.abs(box.x + box.width / 2 - b.x - b.width / 2),
            fits: box.left >= b.left - 1 && box.right <= b.right + 1 };
        });
      });
      expect(offsets.every(v => v.fits)).toBe(true);
      if (screen.id !== 'landscape') for (const v of offsets) expect(v.centered).toBeLessThanOrEqual(2);
      await checkArt(offer.locator('.garage-vfx-art'));
      if (process.env.SHOP_ALIGNMENT_CAPTURE && screen.id === 'portrait')
        await page.screenshot({ path: `${process.env.SHOP_ALIGNMENT_CAPTURE}/shop-card.png` });
      await offer.click();
      await expect(offer).toHaveAttribute('aria-pressed', 'true');
      const detail = page.locator('.demo-detail:visible').first();
      if (screen.compact) await expect(page.locator('.demo-checkout[role="dialog"]')).toBeVisible();
      if (await detail.locator('.demo-detail-art').isVisible()) await checkArt(detail.locator('.demo-detail-art .garage-vfx-art'));
      const title = detail.locator('h4');
      if (await title.isVisible()) await expect(title).toHaveCSS('text-align', 'center');
      if (process.env.SHOP_ALIGNMENT_CAPTURE && screen.id === 'portrait')
        await page.screenshot({ path: `${process.env.SHOP_ALIGNMENT_CAPTURE}/shop-detail.png` });
      await info.attach('offer alignment.json', { body: JSON.stringify(offsets), contentType: 'application/json' });
    });
  });
}

test.describe('Garage pose switch', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, reducedMotion: 'reduce' });
  test('tap has no rectangular system highlight and the flight switch keeps keyboard focus', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    const pose = page.locator('#garage-pose-action');
    await expect(pose).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)', { timeout: ciTimeout(2000) });
    await expect(pose).toHaveAttribute('aria-checked', 'false');
    await pose.tap();
    await expect(pose).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Tab');
    await pose.focus();
    await expect(pose).toBeFocused();
    await expect(pose).not.toHaveCSS('outline-style', 'none');
    await pose.press('Space');
    await expect(pose).toHaveAttribute('aria-checked', 'false');
  });
});

test('rim press and selection keep only the chamfered card frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoHome(page);
  await openGarage(page);
  await openGarageSection(page, 'store');
  await page.locator('[data-rim-open-store]').click();
  const rim = page.locator('[data-rim-panel="store"] [data-rim-style="rim-bridge-5"]');
  await rim.scrollIntoViewIfNeeded();
  const frame = () => rim.evaluate(el => {
    const { animationName, boxShadow, filter, outlineStyle } = getComputedStyle(el);
    return { animationName, boxShadow, filter, outlineStyle, clip: getComputedStyle(el, '::before').clipPath };
  });
  const original = await frame();
  const box = await rim.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const pressed = await frame();
  await page.mouse.up();
  await expect(rim).toHaveAttribute('aria-pressed', 'true');
  const selected = await frame();
  for (const state of [pressed, selected]) {
    expect(state.clip).toMatch(/^polygon/);
    expect(state.clip).toBe(original.clip);
    expect(state.animationName).toBe('none');
    expect(state.boxShadow).toBe('none');
    expect(state.filter).not.toContain('drop-shadow');
    expect(state.outlineStyle).toBe('none');
  }
});

import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { writeFile } from 'node:fs/promises';

test('Studio entry motion settles and honours Comfort, effects off, and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'none' });
  await gotoHome(page);
  await openGarage(page);

  const entry = page.locator('#garage-studio-open');
  const motion = () => entry.evaluate(el => {
    const styles = [getComputedStyle(el), getComputedStyle(el, '::after')];
    return styles.map(style => [style.animationName, style.animationIterationCount]);
  });
  const normal = await motion();
  expect(normal[0][0]).toBe('none');
  expect(normal[1]).toEqual(['garage-entry-sheen', '1']);
  for (const mode of ['comfort', 'off', 'reduced']) {
    if (mode === 'reduced') await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(mode => {
      document.body.classList.toggle('vfx-comfort', mode === 'comfort');
      document.body.dataset.vfxEnabled = String(mode !== 'off');
    }, mode);
    expect((await motion()).map(([name]) => name)).toEqual(['none', 'none']);
  }
});

test('shop offers have stable, distinct keyboard focus and resting selection', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'none' });
  await gotoHome(page);
  await openGarage(page);
  await page.locator('#garage-studio-open').click();
  await page.locator('#garage-screen [data-garage-section="store"]').click();

  const store = page.locator('#garage-screen .wave3-demo-store');
  await expect(store).toBeVisible();
  const id = await store.locator('.demo-item-preview[aria-pressed="false"]').first().getAttribute('data-demo-id');
  const target = store.locator(`button[data-demo-id="${id}"]`);
  // A keyboard event switches input modality before programmatic focus.
  await page.keyboard.press('Tab');
  const before = await target.boundingBox();
  const cardStyle = () => target.evaluate(el => {
    const { outlineStyle, outlineWidth, borderColor, boxShadow } = getComputedStyle(el.closest('.demo-item'));
    return { outlineStyle, outlineWidth, borderColor, boxShadow };
  });
  const resting = await cardStyle();
  await target.focus();
  await expect(target).toBeFocused();
  const focussed = await cardStyle();
  expect(focussed.outlineStyle).not.toBe('none');
  expect(parseFloat(focussed.outlineWidth)).toBeGreaterThanOrEqual(2);
  expect(focussed.outlineStyle).not.toBe(resting.outlineStyle);
  expect(await target.boundingBox()).toEqual(before);
  await expect(target).toHaveAttribute('aria-pressed', 'false');

  await target.press('Space');
  await expect(target).toHaveAttribute('aria-pressed', 'true');
  const selectedFocused = await cardStyle();
  await target.blur();
  const selected = await cardStyle();
  expect(selected.outlineStyle).toBe(resting.outlineStyle);
  expect(selected.borderColor).toBe(selectedFocused.borderColor);
  expect(selected.boxShadow).toBe(selectedFocused.boxShadow);
  expect(selected.borderColor).not.toBe(resting.borderColor);
  expect(await target.boundingBox()).toEqual(before);
  await expect(target).toHaveAttribute('aria-pressed', 'true');
});

async function checkStudioOffer(page, info, [width, height], action) {
  await page.setViewportSize({ width, height });
  await openGarage(page, action);
  const garage = page.locator('#garage-screen');
  await garage.locator('#garage-studio-open')[action]();
  await expect(garage.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`showroom-${width}.png`), scale: 'css' });
  await openGarageSection(page, 'store');
  const header = garage.locator('.garage-heading');
  const brand = header.getByRole('img', { name: 'Skyline Rush' });
  const nav = header.getByRole('button', { name: 'Back to demo menu' });
  const [logo, done, back] = await Promise.all([
    brand.boundingBox(), header.locator('#garage-studio-back').boundingBox(), nav.boundingBox(),
  ]);
  const close = await header.locator('#garage-close').boundingBox();
  const imageSource = await brand.getAttribute('src');
  await writeFile(info.outputPath(`store-header-${width}.json`), JSON.stringify({ logo, done, back, close, imageSource }, null, 2));
  await page.screenshot({ path: info.outputPath(`store-header-${width}.png`), scale: 'css' });
  expect(imageSource).toContain('skyline-rush-wide.svg');
  for (const box of [done, back, close]) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  expect(logo.width, 'wordmark stays legible').toBeGreaterThanOrEqual(70);
  expect(logo.x + logo.width, 'wordmark must not underlap header controls').toBeLessThanOrEqual(Math.min(done.x, back.x));
  expect(logo.x + logo.width).toBeLessThanOrEqual(close.x);
  for (const button of [header.locator('#garage-studio-back'), nav, header.locator('#garage-close')]) {
    await button[action]({ trial: true });
  }
  expect(back.width).toBeGreaterThanOrEqual(44);
  expect(back.height).toBeGreaterThanOrEqual(44);
  const offer = garage.locator('button[data-demo-id="thruster-ion"]');
  // The first product should be readable without scrolling on tall narrow screens.
  if (width <= 610 && height > width) await expect(offer).toBeInViewport({ ratio: .9 });
  await offer.scrollIntoViewIfNeeded();
  const artwork = offer.locator('.garage-vfx-art');
  await expect(artwork.locator('.artwork-img')).toBeVisible();
  const layout = await offer.evaluate(button => {
    const bounds = selector => button.querySelector(selector).getBoundingClientRect();
    const frame = bounds('.garage-vfx-art');
    const image = bounds('.artwork-img');
    const name = bounds('.garage-skin-card-name');
    return { overhang: image.bottom - frame.bottom, labelOverlap: image.bottom - name.top,
      sideBySide: image.right <= name.left + 1 };
  });
  expect(layout.overhang, 'art must stay in its own frame').toBeLessThanOrEqual(1);
  if (!layout.sideBySide) expect(layout.labelOverlap, 'art must not cover the item name').toBeLessThanOrEqual(0);
  await offer[action]({ trial: true }); // Checks the real pointer hit, not only the bounding box.
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`shop-${width}.png`), scale: 'css' });
  await offer[action]();
  await expect(offer).toHaveAttribute('aria-pressed', 'true');
  if (width <= 610 && height > width) {
    const dialog = page.getByRole('dialog', { name: 'Cosmetic preview' });
    await expect(dialog).toBeInViewport({ ratio: .98 });
    await dialog.getByRole('button', { name: 'Inspect preview' }).tap({ trial: true });
    await dialog.locator('[data-studio-close-detail]').tap();
    await expect(dialog).toBeHidden();
    await offer.tap({ trial: true });
  } else {
    const detail = garage.locator('.demo-detail');
    await expect(detail).toContainText('Ion thruster');
    await expect(detail.locator('button').first()).toBeVisible();
  }
  await garage.locator('#garage-close')[action]();
  await expect(garage).toBeHidden();
}

for (const [label, hasTouch, sizes] of [
  ['phone portrait', true, [[320, 740], [390, 844]]],
  ['short landscape', true, [[568, 320], [844, 390]]],
  ['tablet portrait and landscape', true, [[820, 1180], [1180, 820]]],
  ['desktop', false, [[1440, 900]]],
]) {
  test.describe(label, () => {
    test.use({ hasTouch, reducedMotion: 'reduce' });
    test('Studio offers, labels and preview controls stay reachable', async ({ page }, info) => {
      await page.setViewportSize({ width: sizes[0][0], height: sizes[0][1] });
      await gotoHome(page);
      for (const size of sizes) {
        await test.step(size.join('×'), () => checkStudioOffer(page, info, size, hasTouch ? 'tap' : 'click'));
      }
    });
  });
}

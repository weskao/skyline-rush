import { seedGtCareer } from './helpers/gt-progress.js';
import { test, expect, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

for (const quality of ['low', 'medium', 'high']) {
  test(`Garage paint collection has four-across true-color car swatches at ${quality}`, async ({ page }) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.addInitScript(q => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: q, enabled: true })), quality);
    await page.goto('/');
    await openGarage(page);
    await openGarageSection(page, 'paints');
    const options = page.locator('.garage-collection .paint-options button');
    await expect(options).toHaveCount(9);
    const rows = await options.evaluateAll(buttons => buttons.map(button => button.offsetTop));
    expect(rows.slice(0, 4)).toEqual(Array(4).fill(rows[0]));
    expect(rows.slice(4, 8)).toEqual(Array(4).fill(rows[4]));
    expect(rows[8]).toBeGreaterThan(rows[4]);
    expect(rows[4]).toBeGreaterThan(rows[0]);
    await expect(page.locator('body')).toHaveAttribute('data-vfx-quality', quality);
    const paints = ['pearl', 'crimson', 'matte-gray', 'eclipse-yellow', 'aurora', 'glacier', 'coral', 'cobalt', 'obsidian'];
    for (const id of paints) {
      const button = page.locator(`[data-paint="${id}"]`);
      const preview = button.locator('.garage-paint-preview');
      await expect(preview).toHaveAttribute('data-finish', id);
      // The catalog is scrollable and previews are deliberately lazy loaded.
      await preview.scrollIntoViewIfNeeded();
      const box = await preview.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeCloseTo(box.width * 510 / 960, 0);
      expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await expect(preview.locator('img.garage-paint-image')).toBeVisible();
      await expect(preview.locator('img.garage-paint-image')).toHaveAttribute('src', new RegExp(id + '@3x\\.webp'));
      await expect.poll(() => preview.locator('img.garage-paint-image').evaluate(img => [img.naturalWidth, img.naturalHeight])).toEqual([960, 510]);
    }
    const sweep = await page.locator('[data-paint="pearl"] .garage-paint-sheen').evaluate(node => getComputedStyle(node).animationName);
    expect(sweep === 'none').toBe(quality === 'low');
    // Matte Gray keeps every VFX gate (same animation on/off) but sweeps wide and soft instead of a streak.
    const sheen = id => page.locator(`[data-paint="${id}"] .garage-paint-sheen`).evaluate(node => ({ name: getComputedStyle(node).animationName, width: node.offsetWidth, blend: getComputedStyle(node).mixBlendMode }));
    const [matte, glossy] = [await sheen('matte-gray'), await sheen('pearl')];
    expect(matte.name === 'none').toBe(quality === 'low');
    expect(matte.width).toBeGreaterThan(glossy.width * 1.8);
    expect(matte.blend).toBe('normal');
    await expect(page.locator('[data-paint="matte-gray"] .garage-paint-preview')).toHaveAttribute('data-matte', 'true');
    await expect(page.locator('[data-paint="pearl"] .garage-paint-preview')).not.toHaveAttribute('data-matte');
    await page.locator('[data-paint="obsidian"]').click();
    await expect(page.locator('#garage-equip')).toBeDisabled();
    await expect(page.locator('[data-paint="obsidian"]')).toHaveAttribute('aria-pressed', 'true');
    // The existing foldable screenshot upload step preserves real responsive browser evidence.
    const shot = await page.locator('#garage-screen').screenshot({ path: test.info().outputPath(`foldable-garage-paints-${quality}.png`) });
    await test.info().attach(`garage-paints-${quality}-390x844.png`, {body: shot, contentType: 'image/png'});
  });
}

test('Garage paint respects Reduced Motion even on High', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality:'high', enabled:true })));
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'paints');
  const animation = await page.locator('[data-paint="pearl"] .garage-paint-sheen').evaluate(node => getComputedStyle(node).animationName);
  expect(animation).toBe('none');
});

test('Garage selection has no press sweep and keeps previews separate from equipped paint', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: true })));
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'paints');
  const paint = page.locator('[data-paint="crimson"]');
  const pearl = page.locator('[data-paint="pearl"]');

  await paint.click();
  await openGarageSection(page, 'effects');
  await page.locator('[data-skin="thruster-ion"] .garage-skin-preview-hitarea').click();
  await openGarageSection(page, 'paints');
  // Selected cards get no shimmer sweep overlay.
  await expect(page.locator('#garage-screen .garage-selection-flash')).toHaveCount(0);

  await expect(paint).toHaveAttribute('aria-pressed', 'true');
  await expect(paint.getByText('Previewing')).toBeVisible();
  await expect(pearl).toHaveAttribute('data-state', 'equipped');
  expect(await page.evaluate(() => localStorage.getItem('skyline-rush-paint'))).toBeNull(); // settled: absence check
  await page.locator('#garage-equip').click();
  await expect(paint).toHaveAttribute('data-state', 'equipped');
  await expect(paint.getByText('Previewing')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-paint')))).toBe('crimson');
});

test('Garage can undo an owned paint after switching cars and still preview a locked finish', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedGtCareer(page);
  await page.goto('/');
  await page.locator('#garage-button').click();
  const paints = page.getByRole('button', { name: 'Paints', exact: true });
  const cars = page.getByRole('button', { name: 'Cars', exact: true });
  await expect(paints).toBeVisible();
  await paints.click();
  await page.locator('[data-paint="crimson"]').click();
  const equip = page.locator('#garage-equip');
  await expect(equip).toBeInViewport({ ratio: .99 });
  await equip.click();
  await expect(page.locator('[data-paint="crimson"]')).toHaveAttribute('data-state', 'equipped');
  await cars.click();
  await page.locator('[data-car="crimson-gt"]').click();
  await paints.click();
  await expect(page.locator('[data-paint="crimson"]')).toHaveAttribute('data-state', 'equipped');
  const undo = page.getByRole('button', { name: 'Undo paint', exact: true });
  await undo.click();
  await expect(page.locator('[data-paint="pearl"]')).toHaveAttribute('data-state', 'equipped');
  await expect(undo).toBeHidden();
  await page.locator('[data-paint="obsidian"]').click();
  await expect(equip).toBeDisabled();
  await expect(page.locator('[data-paint="obsidian"]')).toHaveAttribute('aria-pressed', 'true');
  await cars.click();
  await page.locator('[data-car="roadster"]').click();
  await paints.click();
  await expect(page.locator('[data-paint="obsidian"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-paint="pearl"]')).toHaveAttribute('data-state', 'equipped');
});

for (const [width, height, locale] of [[1680, 900, 'zh-TW'], [820, 1180, 'en-US']]) {
  test.describe(`Paint tiles at ${width}×${height} (${locale})`, () => {
    test.use({ viewport: { width, height }, locale, reducedMotion: 'reduce', deviceScaleFactor: 1 });
    test('the car art sits above the finish name in a near-square tile', async ({ page }, info) => {
      await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: false })));
      await page.goto('/');
      await openGarage(page);
      await openGarageSection(page, 'paints');
      const tiles = page.locator('.paint-options > button[data-paint]');
      await expect(tiles).toHaveCount(9);
      const layout = await tiles.evaluateAll(buttons => buttons.map(button => {
        const card = button.getBoundingClientRect();
        const art = button.querySelector('.garage-paint-preview').getBoundingClientRect();
        const meta = button.querySelector('.garage-paint-meta').getBoundingClientRect();
        const name = button.querySelector('.garage-paint-name');
        return { top: card.top, width: card.width, height: card.height,
          artBottom: art.bottom, artWidth: art.width, metaTop: meta.top, metaBottom: meta.bottom, cardBottom: card.bottom,
          nameWidth: name.clientWidth, nameScroll: name.scrollWidth };
      }));
      expect(layout[1].top).toBe(layout[0].top);
      for (const tile of layout) {
        expect(tile.width / tile.height).toBeGreaterThanOrEqual(.9);
        expect(tile.width / tile.height).toBeLessThanOrEqual(1.1);
        expect(tile.artWidth).toBeGreaterThan(tile.width * .85);
        expect(tile.artBottom).toBeLessThanOrEqual(tile.metaTop + 1);
        expect(tile.metaBottom).toBeLessThanOrEqual(tile.cardBottom + 1);
        expect(tile.nameScroll).toBeLessThanOrEqual(tile.nameWidth + 1);
      }
      const crimson = tiles.filter({ has: page.locator('[data-finish="crimson"]') });
      await crimson.click();
      await expect(crimson).toHaveAttribute('aria-pressed', 'true');
      await expect(tiles.filter({ has: page.locator('[data-finish="pearl"]') })).toHaveAttribute('data-state', 'equipped');
      await expect(page.locator('#garage-equip')).toBeInViewport({ ratio: .99 });
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`garage-paints-${width}x${height}.png`) });
    });
  });
}

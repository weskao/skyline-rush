import { writeFile } from 'node:fs/promises';
import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test('desktop Garage selection uses only the angled face and preserves keyboard focus', async ({ page }, info) => {
  test.setTimeout(ciTimeout(60_000));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' });
  await gotoHome(page);
  await openGarage(page);

  const nav = page.locator('#garage-desktop-nav .garage-section-nav');
  const cars = nav.locator('[data-garage-section="cars"]');
  const paints = nav.locator('[data-garage-section="paints"]');
  await expect(cars).toHaveAttribute('aria-pressed', 'true');
  await cars.click();
  const face = button => button.evaluate(el => {
    const style = getComputedStyle(el);
    const angle = getComputedStyle(el, '::before');
    const light = el.querySelector('.garage-hud-tab-light');
    return {
      border: style.borderTopColor,
      background: style.backgroundImage,
      shadow: style.boxShadow,
      angled: angle.clipPath.startsWith('polygon('),
      accent: getComputedStyle(light, '::after').opacity,
      focus: getComputedStyle(el, '::after').boxShadow,
    };
  });
  if (process.env.MOTORSPORT_VISUAL) {
    await nav.screenshot({ path: info.outputPath('garage-desktop-categories.png'), scale: 'css' });
  }
  expect(await face(cars)).toMatchObject({
    border: 'rgba(0, 0, 0, 0)', background: 'none', shadow: 'none', angled: true,
  });
  expect((await face(cars)).accent).not.toBe((await face(paints)).accent);
  expect((await cars.boundingBox()).height).toBeGreaterThanOrEqual(44);
  const unfocusedPaint = (await face(paints)).focus;
  await page.keyboard.press('Tab');
  await expect(paints).toBeFocused();
  await expect(paints).toHaveCSS('outline-style', 'none');
  expect((await face(paints)).focus).not.toBe(unfocusedPaint);
  await page.keyboard.press('Space');
  await expect(paints).toHaveAttribute('aria-pressed', 'true');
  await expect(cars).toHaveAttribute('aria-pressed', 'false');
  expect(await cars.evaluate(el => el.matches(':hover'))).toBe(true);
  expect(await face(cars)).toMatchObject({
    border: 'rgba(0, 0, 0, 0)', shadow: 'none', angled: true,
  });
  expect(await cars.evaluate(el => getComputedStyle(el.querySelector('.garage-hud-tab-light'), '::before').opacity)).toBe('1');
  expect(await face(paints)).toMatchObject({
    border: 'rgba(0, 0, 0, 0)', background: 'none', shadow: 'none', angled: true,
  });
  if (process.env.MOTORSPORT_VISUAL) {
    await nav.screenshot({ path: info.outputPath('garage-desktop-keyboard-selection.png'), scale: 'css' });
  }
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(paints).toHaveCSS('outline-style', 'solid');
});

test('desktop Cars keeps the live showroom between Home’s top navigation and the bottom car dock', async ({ page }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoHome(page);
  await openGarage(page);

  const garage = page.locator('#garage-screen');
  const preview = garage.locator('#garage-preview');
  const catalog = garage.locator('.garage-collection');
  const navigation = garage.locator('.garage-section-nav');
  const cars = garage.locator('.garage-car-options');
  const selectSection = id => garage.locator(`[data-garage-section="${id}"]`);
  const measures = {};

  for (const stage of ['home', 'studio']) {
    if (stage === 'studio') await garage.locator('#garage-studio-open').click();
    await expect(garage).toHaveAttribute('data-page', stage);
    await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
    await expect(garage.locator('canvas')).toHaveCount(1);
    const box = await preview.boundingBox();
    const dock = await catalog.boundingBox();
    const nav = await navigation.boundingBox();
    const row = await cars.boundingBox();
    expect(box.width / 1440, stage + ' showroom width share').toBeGreaterThanOrEqual(.88);
    expect(box.height / 900, stage + ' showroom height share').toBeGreaterThanOrEqual(.57);
    expect(dock.y).toBeGreaterThanOrEqual(box.y + box.height);
    if (stage === 'home') {
      await expect(garage.locator('#garage-desktop-nav nav')).toBeVisible();
      expect(nav.y + nav.height).toBeLessThan(box.y);
      expect(nav.width).toBeGreaterThanOrEqual(Math.min(1100, dock.width) - 24);
      expect(row.y).toBeGreaterThanOrEqual(dock.y);
    } else {
      await expect(catalog.locator('nav.garage-section-nav')).toBeVisible();
      expect(nav.width).toBeGreaterThanOrEqual(dock.width - 24);
      expect(row.y).toBeGreaterThanOrEqual(nav.y + nav.height);
    }
    expect(row.y + row.height, stage + ' car row is inside the dock').toBeLessThanOrEqual(dock.y + dock.height);
    measures[stage] = { box, dock, nav, row };
    for (const id of ['roadster', 'crimson-gt', 'riftfin-t2', 'cyan-widebody-gt']) {
      await expect(garage.locator(`[data-car="${id}"]`)).toBeInViewport({ ratio: .99 });
    }
    await expect(selectSection('paints')).toBeInViewport({ ratio: .99 });
    const trialActions = garage.locator('[data-car-trial]');
    await expect(trialActions).toHaveCount(2);
    for (const trial of await trialActions.all()) {
      await expect(trial).toBeInViewport({ ratio: .99 });
      expect((await trial.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`garage-desktop-${stage}.png`), scale: 'css' });
  }

  await garage.locator('#garage-angle-next').click();
  await expect(garage.locator('#garage-angle-name')).toHaveAttribute('data-angle', 'front');
  await selectSection('paints').click();
  await expect(selectSection('paints')).toHaveAttribute('aria-pressed', 'true');
  const rightPreview = await preview.boundingBox();
  const rightCatalog = await catalog.boundingBox();
  expect(rightCatalog.x).toBeGreaterThan(rightPreview.x + rightPreview.width);
  await garage.locator('[data-paint="obsidian"]').click();
  await expect(garage.locator('#garage-equip')).toBeInViewport();
  await expect(garage.locator('#garage-equip')).toBeDisabled();
  await selectSection('store').click();
  await expect(selectSection('store')).toHaveAttribute('aria-pressed', 'true');
  const storePreview = await preview.boundingBox();
  expect((await catalog.boundingBox()).x).toBeGreaterThan(storePreview.x + storePreview.width);
  await selectSection('cars').click();
  await expect(cars).toBeInViewport();
  await expect(garage.locator('canvas')).toHaveCount(1);

  // At the desktop dock breakpoint the car art must still leave space for labels and both 44px trial actions.
  await page.setViewportSize({ width: 1200, height: 760 });
  for (const control of await garage.locator('.garage-car-options > button, [data-car-trial]').all()) {
    await expect(control).toBeInViewport({ ratio: .99 });
    expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }

  await writeFile(info.outputPath('garage-desktop-geometry.json'), JSON.stringify({
    viewport: { width: 1440, height: 900 },
    ...await page.evaluate(() => ({ locale: document.documentElement.lang,
      dpr: devicePixelRatio, quality: document.body.dataset.vfxQuality })),
    ...measures,
  }, null, 2));
});

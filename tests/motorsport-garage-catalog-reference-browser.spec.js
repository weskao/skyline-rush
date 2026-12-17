import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
test('showroom catalog gives the real categories a metal plate without changing their hit areas', async ({ page }, info) => {
  test.setTimeout(ciTimeout(120_000));
  await gotoHome(page);
  await openGarage(page);
  const garage = page.locator('#garage-screen');
  await expect(garage).toHaveAttribute('data-showroom', 'true');
  const cars = garage.locator('[data-garage-section="cars"]');
  const paints = garage.locator('[data-garage-section="paints"]');
  const roadster = garage.locator('[data-car="roadster"]');
  const gt = garage.locator('[data-car="crimson-gt"]');
  const plate = (button) => button.evaluate(el => {
    const style = getComputedStyle(el, '::before');
    return { shape: style.clipPath, pointer: style.pointerEvents, finish: style.backgroundImage };
  });
  const warmth = (button) => button.evaluate(el => getComputedStyle(el).backgroundImage);
  // The Garage selects a car with the shared cyan face (#244a58), never the race screens' amber bevel.
  const cyanFace = 'rgb(36, 74, 88)';
  const steel = await plate(cars);
  expect(steel.shape).toContain('polygon(');
  expect(steel.pointer).toBe('none');
  expect(steel.finish).toContain('gradient');
  expect(await warmth(roadster)).toContain(cyanFace);
  expect(await warmth(roadster)).not.toContain('rgb(255, 230, 166)');
  expect(await warmth(gt)).not.toContain(cyanFace);
  const reachable = button => button.evaluate(el => {
    const r = el.getBoundingClientRect();
    const center = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return Math.min(r.width, r.height) >= 44 && el.contains(center);
  });
  expect(await reachable(paints)).toBe(true);
  const rails = button => button.evaluate(el => ({
    keyboard: el.matches(':focus-visible'),
    selection: getComputedStyle(el, '::before').boxShadow,
    steel: getComputedStyle(el, '::before').backgroundImage,
    focus: getComputedStyle(el, '::after').boxShadow,
    glow: getComputedStyle(el.querySelector('.garage-hud-tab-light'), '::after').opacity,
  }));
  const cyanRail = /rgb\(109, 230, 244\).*inset/;
  // The shared beveled face paints focus inside its inner layer, separate from the selected rail.
  await cars.click();
  expect((await rails(cars)).selection).toMatch(cyanRail);
  expect((await rails(cars)).focus).toBe('none');
  await cars.press('Tab');
  await expect(paints).toBeFocused();
  await expect(paints).toHaveAttribute('aria-pressed', 'false');
  expect((await rails(paints)).selection).toBe('none');
  expect((await rails(paints)).focus).toMatch(/inset/);
  await page.keyboard.press('Enter');
  await expect(paints).toHaveAttribute('aria-pressed', 'true');
  await expect(paints).toBeFocused();
  const focusedSelection = await rails(paints);
  expect(focusedSelection.keyboard).toBe(true);
  expect(focusedSelection.focus).toMatch(/rgb\(214, 248, 255\).*inset/);
  expect(focusedSelection.selection).toMatch(cyanRail);
  expect(focusedSelection.glow).toBe('1');
  // Keyboard focus must not flatten the selected metallic gradient into a single color.
  expect(focusedSelection.steel).toContain('rgb(25, 212, 248)');
  expect((await rails(cars)).selection).toBe('none');
  if (process.env.MOTORSPORT_GARAGE_VISUAL) {
    await garage.locator('.garage-section-nav').screenshot({ path: info.outputPath('garage-catalog-focus-cyan.png'), scale: 'css' });
  }
  await expect(garage.locator('.garage-paints')).toBeVisible();
  // Non-Cars sections deliberately return the catalog to the side rail.
  expect(await reachable(paints)).toBe(true);
  await cars.click();
  await expect(garage.locator('.garage-cars')).toBeVisible();
  await gt.click();
  await expect(gt).toHaveAttribute('data-car-preview', 'true');
  await expect(gt).toHaveAttribute('aria-pressed', 'true');
  await expect(gt).toHaveAttribute('data-car-equipped', 'false');
  await expect(roadster).toHaveAttribute('aria-pressed', 'false');
  await expect(roadster).toHaveAttribute('data-car-equipped', 'true');
  await expect(garage.locator('.garage-car-options button[aria-pressed="true"]')).toHaveCount(1);
  expect(await warmth(roadster)).not.toContain('rgb(255, 230, 166)');
  expect(await warmth(roadster)).not.toContain(cyanFace);
  const selectedBorder = await gt.evaluate(el => getComputedStyle(el).borderTopColor);
  await expect(roadster).not.toHaveCSS('border-top-color', selectedBorder);
  await expect(roadster.locator('.garage-car-badge')).toHaveText('In use');
  expect(await warmth(gt)).toContain(cyanFace);
  expect(await warmth(gt)).not.toContain('rgb(255, 230, 166)');
  if (process.env.MOTORSPORT_GARAGE_VISUAL) {
    await page.screenshot({ path: info.outputPath('garage-catalog-cyan.png'), scale: 'css' });
  }
  await page.emulateMedia({ forcedColors: 'active' });
  expect((await plate(cars)).shape).toBe('none');
  await page.emulateMedia({ forcedColors: 'none' });
  await garage.locator('#garage-studio-open').click();
  await expect(garage).toHaveAttribute('data-page', 'studio');
  await expect(garage).not.toHaveAttribute('data-showroom', 'true');
  await expect(cars).toHaveAttribute('aria-pressed', 'true');
  // Studio keeps its shared bevel, not the showroom-only selected rail.
  expect(await plate(cars)).toMatchObject({ shape: steel.shape, pointer: steel.pointer });
  expect((await rails(cars)).selection).toBe('none');
  expect(await reachable(cars)).toBe(true);
});

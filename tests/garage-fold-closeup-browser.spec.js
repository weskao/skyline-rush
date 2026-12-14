import { expect, gotoHome, openGarage, test } from './helpers/test.js';

test.use({ viewport: { width: 884, height: 720 }, hasTouch: true, reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'viewport', { value: { segments: [
    { left: 0, top: 0, width: 884, height: 348 },
    { left: 0, top: 372, width: 884, height: 348 },
  ] } }));
  await gotoHome(page);
  await openGarage(page);
});

test('tabletop road preview fills more of its own bay without clipping', async ({ page }) => {
  await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'horizontal');
  const preview = page.locator('#garage-preview');
  const bounds = async () => JSON.parse(await preview.getAttribute('data-car-bounds') ?? '{}');
  await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
  await expect.poll(async () => { const b = await bounds(); return (b.maxY - b.minY) / 2; })
    .toBeGreaterThanOrEqual(.42);
  await page.getByRole('switch', {name: 'Doors'}).click();
  await expect(preview).toHaveAttribute('data-doors-open', 'true');
  await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
});

test('the Doors control uses the same visible switch track as Wing', async ({ page }) => {
  const door = page.getByRole('switch', {name: 'Doors'});
  const track = door.locator('.garage-switch-track');
  const wing = page.locator('#garage-wing .garage-switch-track');
  await expect(track).toBeVisible();
  await expect(track).toHaveCSS('width', await wing.evaluate(el => getComputedStyle(el).width));
  const knob = () => track.evaluate(el => getComputedStyle(el, '::after').marginInlineStart);
  const closed = await knob();
  await door.click();
  await expect(door).toHaveAttribute('aria-checked', 'true');
  await expect.poll(knob).not.toBe(closed);
  await expect(door).toHaveAttribute('title', 'Close doors');
});

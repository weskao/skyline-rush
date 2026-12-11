import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';

test.use({ reducedMotion: 'reduce' });

test('wide classic puts the real nitro gauge inside the energy panel with its ordinary color fallback', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(70_000));
  await waitForHome(page);
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(22_000) });
  const gauge = page.locator('#nitro-meter'), map = page.locator('#race-route-map'), speed = page.locator('.speedometer');
  await expect(gauge).toHaveAttribute('role', 'meter');
  await expect(gauge).toHaveAttribute('aria-valuemax', '3');
  await page.evaluate(() => { window.gameplay.race.player.nitro = 1.5; });
  await expect(gauge).toHaveAttribute('aria-valuenow', '1.5');
  const [box, mapBox, speedBox, energy] = await Promise.all([
    gauge.boundingBox(), map.boundingBox(), speed.boundingBox(), page.locator('.flight-telemetry').boundingBox(),
  ]);
  expect(box.x).toBeGreaterThanOrEqual(energy.x);
  expect(box.x + box.width).toBeLessThanOrEqual(energy.x + energy.width);
  expect(box.y).toBeGreaterThanOrEqual(energy.y);
  expect(box.y + box.height).toBeLessThanOrEqual(energy.y + energy.height);
  expect(energy.y).toBeGreaterThanOrEqual(mapBox.y + mapBox.height + 5);
  expect(speedBox.y).toBeGreaterThan(energy.y + energy.height + 55);
  const segments = gauge.locator('.nitro-segment i');
  await expect(segments).toHaveCount(3);
  expect(await segments.evaluateAll(nodes => nodes.map(node => parseFloat(getComputedStyle(node).transform.split('(')[1])))).toEqual([1,.5,0]);
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('desktop-nitro-gauge.png'), scale: 'css' });
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(gauge).toBeVisible();
  await expect.poll(async () => (await gauge.boundingBox()).y).toBeGreaterThan(box.y + 100);
  // The real race can earn charge while the media query changes. Exercise a
  // refill explicitly, then compare the accessible value and fills to the same
  // live snapshot rather than to the seed from the ordinary layout.
  await page.evaluate(() => {
    const { player } = window.gameplay.race;
    player.nitro = Math.max(player.nitro, 1.75);
  });
  await expect.poll(() => gauge.evaluate(meter => {
    const reserve = window.gameplay.race.player.nitro;
    const expectedValue = Math.min(Math.floor(reserve) + .99, Math.round(reserve * 100) / 100);
    const fills = [...meter.querySelectorAll('.nitro-segment i')].map(node => {
      return new DOMMatrixReadOnly(getComputedStyle(node).transform).a;
    });
    return {
      validCharge: reserve >= 1.75 && reserve <= 3,
      matchingValue: meter.getAttribute('aria-valuenow') === String(expectedValue),
      matchingFills: fills.length === 3 && fills.every((value, index) =>
        Math.abs(value - Math.max(0, Math.min(1, reserve - index))) < .001),
    };
  })).toEqual({ validCharge: true, matchingValue: true, matchingFills: true });
});

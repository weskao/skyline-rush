import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';

test.use({ reducedMotion: 'reduce' });

test('wide Classic gives the real desktop speed dial a round face without replacing its reading', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(70_000));
  await waitForHome(page);
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(22_000) });
  const dial = page.locator('.speedometer');
  const face = () => dial.evaluate(node => getComputedStyle(node,'::before').content);
  await expect.poll(face).toBe('""');
  await expect(dial.locator('#speed')).toBeVisible();
  await expect(dial.locator('.speed-ticks > i')).toHaveCount(24);
  await expect(dial.locator('#speed-needle')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => Number(document.querySelector('#speed').textContent))).toBeGreaterThan(0);
  const box = await dial.boundingBox();
  const map = await page.locator('#race-route-map').boundingBox();
  const clock = await page.locator('#race-clock').boundingBox();
  // The current color cockpit shares the right rail: map, then flight telemetry, then speed.
  const energy = await page.locator('.flight-telemetry').boundingBox();
  expect(box.x + box.width).toBeCloseTo(map.x + map.width, 0);
  expect(energy.y).toBeGreaterThanOrEqual(map.y + map.height + 5);
  expect(box.y).toBeGreaterThan(energy.y + energy.height + 55);
  expect(box.y).toBeGreaterThan(clock.y + clock.height + 40);
  if (process.env.MOTORSPORT_VISUAL)
    await dial.screenshot({ path: info.outputPath('matched-dial.png'), scale: 'css' });
  const reference = dial.locator('.speed-reference-rim');
  await expect(reference).toHaveCSS('opacity', '1');
  await expect(dial.locator('#speed')).toHaveCSS('font-style', 'italic');
  const typography = await dial.locator('.speed-number').evaluate(el => {
    const [number, unit] = [...el.children].map(node => node.getBoundingClientRect());
    return unit.top >= number.bottom - 1 && Math.abs((unit.left + unit.right) - (number.left + number.right)) <= 2;
  });
  expect(typography).toBe(true);
  const rim = dial.locator('.speed-dial');
  const highlight = 'rgb(169, 194, 217)';
  await expect(rim).toHaveCSS('stroke', highlight);
  await expect(rim).toHaveCSS('stroke-width', '2.15px');
  // The visual gate has no game-state side effects. Exercise each shared
  // stylesheet boundary synchronously and restore it before the next frame.
  const exclusions = await dial.evaluate(node => {
    const rim = node.querySelector('.speed-dial');
    const withAttribute = (el, key, value) => {
      const previous = el.getAttribute(key);
      try {
        el.setAttribute(key, value);
        return getComputedStyle(rim).stroke;
      } finally {
        if (previous === null) el.removeAttribute(key);
        else el.setAttribute(key, previous);
      }
    };
    return [
      withAttribute(document.body, 'data-race-mode', 'time-attack'),
      withAttribute(document.body, 'data-tutorial', 'active'),
      withAttribute(document.body, 'data-fold-axis', 'vertical'),
      withAttribute(document.body, 'data-sprint-tier', 'nitro'),
      withAttribute(node, 'data-debuff', 'freeze'),
    ];
  });
  for (const stroke of exclusions) expect(stroke).not.toBe(highlight);
  await expect(rim).toHaveCSS('stroke', highlight);
  if (process.env.MOTORSPORT_VISUAL) {
    await expect(page.locator('#countdown')).toBeHidden();
    await page.screenshot({ path: info.outputPath('desktop-speed-face.png'), scale: 'css' });
  }
  await page.emulateMedia({ forcedColors: 'active' });
  await expect.poll(face).toBe('none');
  await expect(reference).toHaveCSS('opacity', '0');
  await expect(rim).not.toHaveCSS('stroke', highlight);
  await expect(dial.locator('#speed')).toBeVisible();
  await expect(dial.locator('#speed-needle')).toHaveCount(1);
});

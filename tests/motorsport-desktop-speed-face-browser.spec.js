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
  const housing = dial.locator('.speed-housing');
  await expect(housing).toBeVisible();
  await expect(dial.locator('#speed')).toBeVisible();
  await expect(dial.locator('.speed-ticks > i')).toHaveCount(24);
  await expect(dial.locator('#speed-needle')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => Number(document.querySelector('#speed').textContent))).toBeGreaterThan(0);
  const box = await dial.boundingBox();
  const map = await page.locator('#race-route-map').boundingBox();
  const clock = await page.locator('#race-clock').boundingBox();
  const rank = await page.locator('.position-stat').boundingBox();
  const energy = await page.locator('.flight-telemetry').boundingBox();
  const { width, height } = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x).toBeCloseTo(rank.x, -1);
  expect(box.x + box.width).toBeLessThan(width * .35);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  expect(map.x).toBeGreaterThan(width * .72);
  expect(energy.x).toBeGreaterThan(width * .72);
  expect(energy.x + energy.width).toBeLessThanOrEqual(width);
  expect(energy.x + energy.width).toBeCloseTo(map.x + map.width, 0);
  expect(energy.y).toBeGreaterThanOrEqual(map.y + map.height + 5);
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
  await expect(housing).toHaveCSS('fill', 'url("#speed-housing-paint")');
  await expect(reference).toHaveCSS('stroke', 'url("#speed-reference-gradient")');
  // The same normalized SVG and active-segment slots survive layout, mode
  // and gameplay palette changes; none swaps in a second gauge face.
  const signatures = await dial.evaluate(node => {
    const svg = node.querySelector('.speed-dial');
    const signature = () => [svg.getAttribute('viewBox'), svg.querySelector('.speed-housing').getAttribute('d'),
      svg.querySelector('.speed-reference-rim').getAttribute('d'),
      node.querySelectorAll('.speed-ticks > i').length, node.querySelectorAll('#speed-needle').length];
    const original = signature();
    const withAttribute = (el, key, value) => {
      const previous = el.getAttribute(key);
      try {
        el.setAttribute(key, value);
        return signature();
      } finally {
        if (previous === null) el.removeAttribute(key);
        else el.setAttribute(key, previous);
      }
    };
    return [original,
      withAttribute(document.body, 'data-race-mode', 'time-attack'),
      withAttribute(document.body, 'data-tutorial', 'active'),
      withAttribute(document.body, 'data-fold-axis', 'vertical'),
      withAttribute(document.body, 'data-sprint-tier', 'nitro'),
      withAttribute(node, 'data-debuff', 'freeze'),
    ];
  });
  for (const geometry of signatures) expect(geometry).toEqual(signatures[0]);
  if (process.env.MOTORSPORT_VISUAL) {
    await expect(page.locator('#countdown')).toBeHidden();
    await page.screenshot({ path: info.outputPath('desktop-speed-face.png'), scale: 'css' });
  }
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(reference).toHaveCSS('opacity', '0');
  await expect(housing).not.toHaveCSS('fill', 'url("#speed-housing-paint")');
  await expect(housing).toBeVisible();
  await expect(dial.locator('#speed')).toBeVisible();
  await expect(dial.locator('#speed-needle')).toHaveCount(1);
});

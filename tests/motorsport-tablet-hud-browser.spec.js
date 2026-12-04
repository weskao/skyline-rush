import { test, expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

test('the tablet keeps a real curved speed instrument above the separate native driving controls', async ({ page }, info) => {
  test.setTimeout(ciTimeout(65_000));
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-auto', 'off');
    localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'buttons', size: 'M' }));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
  });
  await page.goto('/');
  await waitForHome(page);
  await page.locator('#start-button').tap();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(20_000) });
  const speedometer = page.locator('.speedometer');
  const ticks = speedometer.locator('.speed-ticks > i');
  await expect(ticks).toHaveCount(24);
  await expect(speedometer).toHaveCSS('display', 'grid');
  const endpoints = await ticks.evaluateAll(nodes => nodes.map(node => {
    const { x, y } = node.getBoundingClientRect();
    return { x, y };
  }));
  const top = endpoints[Math.floor(endpoints.length / 2)];
  expect(top.y, 'the same live ticks form a readable arc').toBeLessThan(Math.min(endpoints[0].y, endpoints.at(-1).y) - 16);
  const speedBox = await speedometer.boundingBox();
  const controls = await page.locator('#touch-controls button[data-control]:visible').evaluateAll(nodes => nodes.map(node => {
    const { x, y, width, height, right, bottom } = node.getBoundingClientRect();
    return { id: node.dataset.control, x, y, width, height, right, bottom };
  }));
  expect(controls.length).toBeGreaterThanOrEqual(4);
  for (const { id, x, y, width, height, right, bottom } of controls) {
    expect(width, id).toBeGreaterThanOrEqual(44);
    expect(height, id).toBeGreaterThanOrEqual(44);
    const overlap = x < speedBox.x + speedBox.width && right > speedBox.x && y < speedBox.y + speedBox.height && bottom > speedBox.y;
    expect(overlap, `speed instrument does not cover ${id}`).toBe(false);
  }
  await expect(page.locator('#speed')).toHaveText(/^\d+$/);
  await expect(page.locator('#countdown')).toBeHidden();
  await page.screenshot({ path: info.outputPath('tablet-racing-instrument.png'), animations: 'disabled', scale: 'css' });
});

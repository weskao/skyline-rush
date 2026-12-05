import { test, expect, gotoHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

test('the phone landscape map docks left only while the measured gap is free', async ({ page }, info) => {
  test.setTimeout(ciTimeout(120_000));
  await page.addInitScript(() => {
    // Competitive retains the measured left radar dock. Hybrid uses the new color layout.
    localStorage.setItem('skyline-rush-hud-mode', 'competitive');
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'buttons', hand: 'right' }));
  });
  await gotoHome(page);
  await waitForWorldFrame(page);
  await page.locator('#start-button').tap();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(45_000) });
  await expect(page.locator('#countdown')).toBeHidden();
  const map = page.locator('#race-route-map');
  await expect(map).toHaveAttribute('data-reference-dock', 'left');
  expect(await map.evaluate(map => {
    const bounds = map.getBoundingClientRect();
    const selects = '.position-stat, .leaderboard, .mode-indicator, .flight-telemetry, .speedometer, .toolbar, #touch-controls [data-control], .touch-pad';
    const hit = [...document.querySelectorAll(selects)].filter(el => el.checkVisibility({ visibilityProperty: true })).filter(el => {
      const other = el.getBoundingClientRect();
      return bounds.left < other.right && bounds.right > other.left && bounds.top < other.bottom && bounds.bottom > other.top;
    });
    return { offRoad: bounds.right < innerWidth * .325, clear: hit.map(el => el.className) };
  })).toEqual({ offRoad: true, clear: [] });
  await expect(map.locator('#distance')).toBeVisible();
  expect(await map.evaluate(el => {
    const face = getComputedStyle(el, '::before');
    const route = el.querySelector('svg').getBoundingClientRect();
    const dock = el.getBoundingClientRect();
    const caption = el.querySelector('.progress-bar').getBoundingClientRect();
    const diameter = parseFloat(face.width);
    return {
      round: face.borderRadius === '50%' && face.width === face.height,
      withinDock: diameter >= 50 && diameter < dock.width && dock.top + diameter < caption.top,
      routeFits: route.width === route.height && route.width <= diameter * .72
        && Math.abs((route.left + route.right) - (dock.left + dock.right)) < 2
        && Math.abs(route.top + route.height / 2 - (dock.top + diameter / 2)) < 3,
    };
  })).toEqual({ round: true, withinDock: true, routeFits: true });
  const clock = page.locator('#race-clock');
  await expect(clock.locator('#timer')).toBeVisible();
  const [clockBox, toolbarBox] = await Promise.all([clock.boundingBox(), page.locator('.toolbar').boundingBox()]);
  expect(clockBox.x).toBeGreaterThan(toolbarBox.x + toolbarBox.width);
  expect(clockBox.y).toBeLessThan(30);
  expect(clockBox.x + clockBox.width).toBeLessThanOrEqual(844 - 12);
  const timerBox = await clock.locator('#timer').boundingBox();
  expect(timerBox.x).toBeGreaterThanOrEqual(clockBox.x + 1);
  expect(timerBox.x + timerBox.width).toBeLessThanOrEqual(clockBox.x + clockBox.width - 1);
  await page.screenshot({ path: info.outputPath('phone-landscape-real-map.png'), scale: 'css' });
  await page.setViewportSize({ width: 740, height: 360 });
  await expect(map).not.toHaveAttribute('data-reference-dock', 'left');
  await expect.poll(async () => (await map.boundingBox())?.x).toBeGreaterThan(640);
  expect(await map.evaluate(el => getComputedStyle(el, '::before').content)).toBe('none');
  await expect.poll(async () => (await clock.boundingBox())?.x).toBeLessThan(130);
  await expect(map.locator('#distance')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(map).toHaveAttribute('data-reference-dock', 'left');
  await page.emulateMedia({ forcedColors: 'active' });
  expect(await map.evaluate(el => getComputedStyle(el, '::before').content)).toBe('none');
  await expect(map.locator('#distance')).toBeVisible();
  await page.emulateMedia({ forcedColors: 'none' });
  await expect(map).toHaveAttribute('data-reference-dock', 'left');
  await page.locator('#pause-button').tap();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
  await expect(map).not.toHaveAttribute('data-reference-dock', 'left');
  await page.locator('#pause-route-map').tap();
  await expect(page.locator('#route-map-preview')).toBeVisible();
});

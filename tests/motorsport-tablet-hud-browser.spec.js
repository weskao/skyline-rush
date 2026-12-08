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

for (const hand of ['left', 'right']) {
  test('tablet slide hint clears instruments with ' + hand + '-hand steering', async ({ page }, info) => {
    test.setTimeout(ciTimeout(70_000));
    await page.addInitScript(steeringHand => {
      localStorage.setItem('skyline-rush-music', 'off');
      localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'slide', size: 'M', hand: steeringHand }));
    }, hand);
    await page.goto('/');
    await waitForHome(page);
    await page.locator('#start-button').tap();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(25_000) });
    const pad = page.locator('.touch-pad');
    const ring = pad.locator('.pad-ring');
    await expect(ring).toHaveCSS('opacity', '0.25');
    const placement = await ring.evaluate(node => {
      const box = el => el.getBoundingClientRect().toJSON();
      const r = box(node), target = node.parentElement;
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const blocks = ['#live-speedometer', '.flight-telemetry', '#race-route-map'];
      const hit = document.elementFromPoint(x, y);
      return {
        center: { x, y },
        hit: target.contains(hit),
        within: r.bottom <= target.getBoundingClientRect().bottom,
        overlaps: blocks.filter(selector => {
          const el = document.querySelector(selector);
          if (!el?.checkVisibility({ visibilityProperty: true })) return false;
          const b = box(el);
          return r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom;
        }),
      };
    });
    expect(placement.overlaps, 'the visual hint does not cover an instrument or the map').toEqual([]);
    expect(placement.hit, 'the lower cue is still inside the real slide target').toBe(true);
    expect(placement.within).toBe(true);
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('tablet-slide-' + hand + '.png'), scale: 'css' });
    const session = await page.context().newCDPSession(page);
    const point = { id: 1, x: placement.center.x, y: placement.center.y - 28 };
    try {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await expect(ring).toHaveCSS('opacity', '0.35');
      const active = await ring.boundingBox();
      expect(Math.abs(active.x + active.width / 2 - point.x)).toBeLessThan(2);
      expect(Math.abs(active.y + active.height / 2 - point.y)).toBeLessThan(2);
    } finally {
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    }
  });
}

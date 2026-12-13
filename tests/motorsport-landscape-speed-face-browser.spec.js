import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { resizeTo } from './helpers/viewport.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ viewport: { width: 844, height: 390 }, locale: 'en-US', isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
test.beforeEach(async ({ page }) => {
  // This guest gameplay check uses only the local game server and its assets.
  await page.context().route(url => /^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), route => route.abort());
  await page.addInitScript(() => {
    // Competitive retains its circular radar. Hybrid uses the wide color layout.
    localStorage.setItem('skyline-rush-hud-mode', 'competitive');
    localStorage.setItem('skyline-rush-auto', 'off');
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'buttons', hand: 'left', size: 'M' }));
  });
});

test('landscape presents a wider live left-side dial without taking road or touch targets', async ({ gameplayPage: page, browserName }, info) => {
  test.setTimeout(ciTimeout(110_000));
  await waitForHome(page);
  await page.locator('#start-button').tap();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
  await expect(page.locator('#countdown')).toBeHidden();
  const dial = page.locator('.speedometer');
  const charge = page.locator('.flight-telemetry');
  const map = page.locator('#race-route-map');
  const timer = page.locator('#race-clock');
  for (const [width, height, simulatedInset] of [[844,390,0],[800,390,8],[932,430,22]]) {
    // The safe-area override uses CDP. Other engines still exercise every viewport.
    const inset = browserName === 'chromium' ? simulatedInset : 0;
    if (width !== 844) await resizeTo(page, width, height, inset ? { top: 0, bottom: 0, left: inset, right: inset } : undefined);
    await expect(map).toHaveAttribute('data-reference-dock','right');
    await expect(dial.locator('.speed-reference-rim')).toHaveCSS('opacity', '1');
    await expect(dial.locator('#speed')).toHaveCSS('font-style', 'italic');
    const [d,c,m,t] = await Promise.all([dial.boundingBox(),charge.boundingBox(),map.boundingBox(),timer.boundingBox()]);
    expect(d.width).toBeGreaterThanOrEqual(132);
    expect(d.x).toBeGreaterThanOrEqual(inset);
    expect(d.x + d.width).toBeLessThan(width * .34);
    expect(t.y + t.height).toBeLessThanOrEqual(d.y);
    expect(d.x + d.width).toBeLessThan(c.x);
    expect(m.x).toBeGreaterThan(width * .65);
    expect(d.x < m.x + m.width && d.x + d.width > m.x && d.y < m.y + m.height && d.y + d.height > m.y).toBe(false);
    const points = await page.locator('#touch-controls button[data-control]:visible').evaluateAll(nodes => nodes.map(el => {
      const b = el.getBoundingClientRect();
      return { x:b.x, y:b.y, w:b.width, h:b.height, hit:el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)) };
    }));
    expect(points.length).toBe(7);
    for (const b of points) {
      expect(Math.min(b.w,b.h)).toBeGreaterThanOrEqual(44);
      expect(b.hit).toBe(true);
      if (b.x >= width * .55) expect(b.y).toBeGreaterThanOrEqual(c.y + c.height);
      if (b.x < d.x + d.width && b.x + b.w > d.x) expect(b.y).toBeGreaterThanOrEqual(d.y + d.height);
    }
  }
  if (process.env.MOTORSPORT_VISUAL) {
    await dial.screenshot({ path: info.outputPath('matched-dial.png'), scale: 'css' });
    await page.screenshot({ path:info.outputPath('landscape-speed-face.png'),scale:'css' });
  }
});

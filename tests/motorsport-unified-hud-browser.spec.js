import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const profiles = [
  ['desktop', 1440, 900, false, 'hybrid', 'left'],
  ['narrow portrait', 320, 568, true, 'hybrid', 'left'],
  ['portrait', 390, 844, true, 'competitive', 'right'],
  ['phone landscape', 844, 390, true, 'competitive', 'left'],
  ['tablet portrait', 820, 1180, true, 'hybrid', 'left'],
  ['tablet landscape', 1180, 820, true, 'hybrid', 'right'],
  ['book fold', 844, 390, true, 'competitive', 'right', [
    { left: 0, top: 0, width: 410, height: 390 },
    { left: 434, top: 0, width: 410, height: 390 },
  ]],
  ['tabletop fold', 820, 1180, true, 'hybrid', 'left', [
    { left: 0, top: 0, width: 820, height: 574 },
    { left: 0, top: 606, width: 820, height: 574 },
  ]],
];

for (const [name, width, height, touch, hud, hand, segments] of profiles) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce',
      gameplaySearch: '?seed=12345' });
    test('one left speedometer keeps its slot through countdown, road and real flight', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      // Retain the real warmup, controls and HUD; hold only the 3→2 clock so
      // geometry is sampled consistently on a cold software renderer.
      await page.route(url => url.pathname === '/src/frame-pacing.ts', async route => {
        const response = await route.fetch();
        const source = await response.text();
        const anchor = 'race.countdown = Math.max(0, race.countdown - elapsed);';
        if (source.split(anchor).length !== 2) throw new Error('Missing or repeated countdown clock anchor');
        await route.fulfill({ response, body: source.replace(anchor, 'if (!globalThis.__unifiedHudHoldCountdown) ' + anchor) });
      });
      await page.addInitScript(({ hud, hand, segments }) => {
        window.__unifiedHudHoldCountdown = true;
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-locale', 'zh-TW');
        localStorage.setItem('skyline-rush-hud-mode', hud);
        localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'buttons', hand }));
        if (segments) Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
      }, { hud, hand, segments });
      await page.reload();
      await waitForHome(page);
      const speed = page.locator('#live-speedometer');
      const map = page.locator('#race-route-map');
      await page.locator('#start-button')[touch ? 'tap' : 'click']();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown');
      await expect(page.locator('#countdown-number')).toHaveText('3');
      await expect(map).toBeHidden();

      const gaugeRect = async () => speed.evaluate(node => node.getBoundingClientRect().toJSON());
      const mapRect = () => map.evaluate(node => node.getBoundingClientRect().toJSON());
      const before = await gaugeRect();
      const startMap = await mapRect();
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('unified-countdown-hud.png'), scale: 'css' });
      expect(before.left).toBeGreaterThanOrEqual(0);
      expect(before.left, `left dock: ${JSON.stringify(before)}`).toBeLessThan(width * .15);
      expect((before.left + before.right) / 2).toBeLessThan(width * .34);
      expect(startMap.right).toBeGreaterThan(width * .65);
      expect(startMap.top).toBeLessThan(height * .41);
      if (segments) {
        expect(before.right).toBeLessThanOrEqual(segments[0].left + segments[0].width);
        if (name === 'tabletop fold') expect(before.top).toBeGreaterThanOrEqual(segments[1].top);
        expect(startMap.bottom).toBeLessThanOrEqual(segments[name === 'tabletop fold' ? 0 : 1].top + segments[name === 'tabletop fold' ? 0 : 1].height);
      }

      await page.evaluate(() => {
        window.__unifiedHudHoldCountdown = false;
        window.gameplay.race.countdown = .01;
      });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await expect(page.locator('#countdown')).toBeHidden();
      await expect(map).toBeVisible();
      const road = await gaugeRect();
      const roadMap = await mapRect();
      expect(Math.abs(roadMap.right - startMap.right)).toBeLessThanOrEqual(1);
      expect(Math.abs(roadMap.top - startMap.top), `map top: ${startMap.top} → ${roadMap.top}`).toBeLessThanOrEqual(1);
      for (const edge of ['left', 'top', 'right', 'bottom']) {
        expect(Math.abs(road[edge] - before[edge]), `${edge} across the start: ${before[edge]} → ${road[edge]}`).toBeLessThanOrEqual(1);
      }
      if (name === 'book fold') {
        const bounds = await page.locator('#race-info .position-stat, #touch-controls button[data-control]:visible').evaluateAll(nodes =>
          nodes.map(node => ({ id: node.dataset.control ?? 'rank and style', ...node.getBoundingClientRect().toJSON() })));
        for (const box of bounds) {
          expect(road.left < box.right && road.right > box.left && road.top < box.bottom && road.bottom > box.top, box.id).toBe(false);
        }
      }
      await expect(speed).toHaveCount(1);
      await expect(speed).toBeVisible();
      await page.evaluate(() => { window.gameplay.race.player.speed = 60; });
      await page.keyboard.down('Space');
      try {
        await expect.poll(() => page.evaluate(() => window.gameplay.race.player.altitude)).toBeGreaterThan(3);
        const air = await gaugeRect();
        for (const edge of ['left', 'top', 'right', 'bottom']) {
          expect(Math.abs(air[edge] - road[edge]), `${edge} in flight`).toBeLessThanOrEqual(1);
        }
        await expect(page.locator('#speed')).toHaveText(/^\d+$/);
        if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('unified-left-hud.png'), scale: 'css' });
      } finally { await page.keyboard.up('Space'); }
    });
  });
}

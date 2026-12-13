import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { resizeTo } from './helpers/viewport.js';
import { ciTimeout } from './helpers/ci.js';

for (const [steering, hand] of [['buttons', 'right'], ['slide', 'left']]) test.describe(`landscape color ${steering}`, () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', gameplaySearch: '?seed=12345' });
  test.beforeEach(async ({ page }) => {
    await page.context().route(url => /^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), route => route.abort());
    await page.addInitScript(({ steering, hand }) => {
      localStorage.setItem('skyline-rush-auto', steering === 'buttons' ? 'off' : 'on');
      localStorage.setItem('skyline-rush-hud-mode', 'hybrid');
      localStorage.setItem('skyline-rush-music', 'off');
      localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: steering, hand, size: 'M' }));
    }, { steering, hand });
  });

  test('landscape color HUD gives the thumb controls clear space below the edge instruments', async ({ gameplayPage: page, browserName }, info) => {
    test.setTimeout(ciTimeout(110_000));
    await waitForHome(page);
    await page.locator('#start-button').tap();
    await page.evaluate(() => { window.gameplay.race.countdown = .01; });
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    await expect(page.locator('#countdown')).toBeHidden();

    for (const [width, height, requested] of [[844, 390, 0], [932, 430, 18]]) {
      const inset = browserName === 'chromium' ? requested : 0;
      if (width !== 844) await resizeTo(page, width, height, inset ? { left: inset, right: inset, top: 0, bottom: 0 } : undefined);
      const g = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
        const overlap = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
        const dial = rect('.speedometer'), energy = rect('.flight-telemetry'), map = rect('#race-route-map');
        const targets = [...document.querySelectorAll('#touch-controls button[data-control]')]
          .filter(el => el.checkVisibility({ visibilityProperty: true }))
          .map(el => {
            const r = el.getBoundingClientRect();
            return { id: el.dataset.control, top: r.top, bottom: r.bottom, size: Math.min(r.width, r.height), left: r.left, right: r.right,
              hit: el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)),
              overlap: [dial, energy, map].some(a => overlap(a, r)) };
          });
        return { dial, energy, map, ring: rect('.touch-pad .pad-ring'), time: rect('#race-clock'), bar: rect('.topbar .toolbar'), targets };
      });
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`landscape-color-cockpit-${width}.png`), scale: 'css' });
      expect(g.time.right).toBeLessThan(width * .28);
      expect(g.dial.left).toBeGreaterThanOrEqual(inset);
      expect(g.dial.right).toBeLessThan(width * .29);
      expect(g.dial.top).toBeGreaterThan(g.time.bottom + 8);
      expect(g.dial.bottom).toBeGreaterThan(height * .57);
      expect(g.map.left).toBeGreaterThan(width * .68);
      expect(g.map.right).toBeLessThanOrEqual(width - inset - 8);
      expect(g.map.top).toBeGreaterThan(g.bar.bottom + 2);
      expect(g.energy.top).toBeGreaterThan(g.map.bottom + 4);
      expect(g.energy.right).toBeCloseTo(g.map.right, 0);
      expect(g.targets).toHaveLength(steering === 'buttons' ? 7 : 3);
      if (steering === 'slide') expect(g.dial.bottom + 3).toBeLessThanOrEqual(g.ring.top);
      expect(g.targets.filter(b => b.size < 44 || !b.hit || b.overlap || b.left < inset || b.right > width - inset)).toEqual([]);
    }
  });
});

import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const [width, height, locale, hand, mode] of [
  [390, 844, 'zh-TW', 'left', 'buttons'], [430, 932, 'en', 'right', 'buttons'], [390, 844, 'en', 'left', 'slide'],
]) {
  test.describe(`color portrait cockpit ${width}x${height} ${mode}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', gameplaySearch: '?seed=12345' });
    test.beforeEach(async ({ page }) => {
      await page.context().route(url => /^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), route => route.abort());
      await page.addInitScript(({ locale, hand, mode }) => {
        localStorage.setItem('skyline-rush-locale', locale);
        localStorage.setItem('skyline-rush-auto', mode === 'buttons' ? 'off' : 'on');
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode, hand, size: 'M' }));
      }, { locale, hand, mode });
    });

    test('keeps the top lanes and speed dial clear of real steering and action targets', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      await waitForHome(page);
      await page.locator('#start-button').tap();
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await expect(page.locator('#countdown')).toBeHidden();
      await expect(page.locator(mode === 'buttons' ? '#touch-controls .touch-steer' : '.touch-pad')).toBeVisible();

      const g = await page.evaluate(() => {
        const read = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
        const view = { time: read('#race-clock'), map: read('#race-route-map'), rank: read('.position-stat > .race-place'),
          charge: read('.flight-telemetry'), dial: read('.speedometer'), tools: read('.topbar .toolbar') };
        const overlaps = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
        const buttons = [...document.querySelectorAll('#touch-controls button[data-control]')].filter(b => b.checkVisibility({ visibilityProperty: true }));
        return { ...view, ring: read('.touch-pad .pad-ring'), targets: buttons.map(b => {
          const r = b.getBoundingClientRect();
          return { name: b.dataset.control, clipped: Math.min(r.width, r.height) < 44 || r.left < 0 || r.right > innerWidth,
            hit: b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)),
            overlaps: [view.dial, view.charge].some(rect => overlaps(rect, r)) };
        }) };
      });
      expect(g.time.left).toBeLessThan(width * .20);
      expect(g.time.top).toBeGreaterThanOrEqual(g.rank.bottom - 1);
      expect(g.map.left).toBeGreaterThan(width * .48);
      expect(g.map.top).toBeGreaterThan(g.tools.bottom + 3);
      expect(g.charge.top).toBeGreaterThanOrEqual(g.map.bottom + 4);
      expect(g.charge.right).toBeCloseTo(g.map.right, 0);
      expect(g.dial.left).toBeLessThan(width * .13);
      expect(g.dial.top).toBeGreaterThan(height * .49);
      expect(g.targets).toHaveLength(mode === 'buttons' ? 7 : 3);
      if (mode === 'slide') expect(g.dial.bottom + 4).toBeLessThanOrEqual(g.ring.top);
      expect(g.targets.filter(b => b.clipped || !b.hit || b.overlaps)).toEqual([]);
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('portrait-color-cockpit.png'), scale: 'css' });
    });
  });
}

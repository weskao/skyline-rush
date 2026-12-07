import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { resizeTo } from './helpers/viewport.js';

for (const locale of ['en', 'zh-TW']) {
  test.describe(`tall manual Competitive cockpit charge rail ${locale}`, () => {
    test.use({ viewport: { width: 390, height: 844 }, locale: locale === 'en' ? 'en-US' : locale,
      isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    test.beforeEach(async ({ page }) => {
      // This guest gameplay check uses only the local game server and its assets.
      await page.context().route(url => /^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), route => route.abort());
      await page.addInitScript(lang => {
        localStorage.setItem('skyline-rush-locale', lang);
        localStorage.setItem('skyline-rush-auto', 'off');
        // Competitive retains the stacked rail. The reference Hybrid cockpit
        // puts charge below the map and has its own portrait geometry spec.
        localStorage.setItem('skyline-rush-hud-mode', 'competitive');
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'buttons', hand: 'left', size: 'M' }));
      }, locale);
    });
    test('stays under the dial and retains live altitude, fuel and sprint status beside usable controls', async ({ gameplayPage: page, browserName }, info) => {
      test.setTimeout(ciTimeout(110_000));
      await waitForHome(page);
      await expect(page.locator('body')).toHaveAttribute('data-hud-mode', 'competitive');
      await page.locator('#start-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await expect(page.locator('#countdown')).toBeHidden();
      await page.evaluate(async () => { await document.fonts.ready; });
      const rail = page.locator('.flight-telemetry');
      const dial = page.locator('.speedometer');
      const meter = rail.getByRole('meter', { name: locale === 'en' ? 'Thruster charge' : '推進器電量', exact: true });
      for (const [width, height, bottom] of [[390, 844, 0], [360, 800, 34], [430, 932, 34]]) {
        if (width !== 390) await resizeTo(page, width, height, browserName === 'chromium'
          ? { top: 45, bottom, left: 0, right: 0 } : undefined);
        const [r, s] = await Promise.all([rail.boundingBox(), dial.boundingBox()]);
        expect(r.height, `${width}×${height} cockpit charge rail height`).toBeLessThanOrEqual(92);
        expect(r.x).toBeGreaterThan(8);
        expect(r.x + r.width).toBeLessThan(width - 8);
        expect(s.y + s.height).toBeLessThan(r.y);
        const controls = await page.locator('#touch-controls button[data-control]:visible').evaluateAll(nodes => nodes.map(el => {
          const b = el.getBoundingClientRect();
          return { width: b.width, height: b.height, y: b.y, hit: el.contains(document.elementFromPoint(b.left + b.width / 2,b.top + b.height / 2)) };
        }));
        expect(controls.length).toBeGreaterThanOrEqual(7);
        for (const control of controls) {
          expect(Math.min(control.width, control.height)).toBeGreaterThanOrEqual(44);
          expect(control.hit).toBe(true);
          expect(control.y).toBeGreaterThanOrEqual(r.y + r.height);
        }
      }
      for (const selector of ['#altitude', '#fuel-value', '#fuel-caption', '#nitro-status']) await expect(rail.locator(selector)).toBeVisible();
      await expect(meter).toHaveAttribute('aria-valuenow', '100');
      await page.evaluate(() => { window.gameplay.race.player.fuel = 43; });
      await expect.poll(async () => Number(await meter.getAttribute('aria-valuenow'))).toBeLessThan(85);
      await expect.poll(() => rail.evaluate(el => el.querySelector('#fuel-value').textContent ===
        el.querySelector('#fuel-meter').getAttribute('aria-valuenow'))).toBe(true);
      await resizeTo(page, 390, 844, browserName === 'chromium' ? { top: 0, bottom: 0, left: 0, right: 0 } : undefined);
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`portrait-charge-rail-${locale}.png`), scale: 'css' });
      if (browserName === 'chromium') {
        await page.emulateMedia({ forcedColors: 'active' });
        await expect(meter).toBeVisible();
        await expect(rail.locator('#altitude')).toBeVisible();
        expect((await rail.boundingBox()).height).toBeGreaterThan(92);
      }
    });
  });
}

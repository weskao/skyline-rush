import { clickLobbyOption } from './helpers/home-lobby.js';
import { expect, gotoHome, waitForWorldFrame, test } from './helpers/test.js';

const profiles = [
  { width: 1440, height: 900, locale: 'en', touch: false },
  { width: 390, height: 844, locale: 'zh-TW', touch: true },
  { width: 844, height: 390, locale: 'en', touch: true },
];
for (const { width, height, locale, touch } of profiles) {
  test.describe(`track hand-off at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block',
      reducedMotion: touch ? 'reduce' : 'no-preference' });

    test('uses one delayed overlay for a chooser route and the circuit mode route', async ({ page }) => {
      await page.addInitScript(value => {
        localStorage.setItem('skyline-rush-locale', value);
        localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
        // Hold only real published completion events; the game still builds and paints the scene.
        const dispatch = HTMLCanvasElement.prototype.dispatchEvent;
        HTMLCanvasElement.prototype.dispatchEvent = function (event) {
          if (this.id === 'world' && event.type === 'skyline:showcase-frame' && event.detail === window.trackLoadHold) {
            window.trackLoadRelease = () => dispatch.call(this, event);
            return true;
          }
          return dispatch.call(this, event);
        };
        // The overlay's first painted frame is already fully composed: scrim, art, copy and rail.
        addEventListener('DOMContentLoaded', () => new MutationObserver(records => {
          for (const { target } of records) {
            if (target.id === 'track-loading' && !target.hidden)
              requestAnimationFrame(() => { window.trackLoadFirstOpacity = getComputedStyle(target).opacity; });
            // Home must never show between the chooser's exit and the overlay.
            if (target.id === 'track-chooser' && !target.open)
              window.trackLoadCoveredAtClose = !document.querySelector('#track-loading').hidden;
          }
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] }));
      }, locale);
      await gotoHome(page);
      await waitForWorldFrame(page);
      const overlay = page.locator('#track-loading');
      const action = touch ? 'tap' : 'click';
      const hold = id => page.evaluate(route => { window.trackLoadHold = route; delete window.trackLoadRelease; }, id);
      async function verify(id, art) {
        await expect(overlay).toBeVisible();
        await expect(overlay).toHaveAttribute('aria-busy', 'true');
        await expect.poll(() => page.evaluate(() => window.trackLoadFirstOpacity)).toBe('1');
        await expect(overlay.locator('.track-loading-kicker')).toHaveText(locale === 'en' ? 'LOADING TRACK' : '載入賽道');
        await expect(overlay.locator('.track-loading-name')).toHaveText(await page.locator('#lobby-track-name').textContent());
        await expect(overlay.locator('.track-loading-meta')).toHaveText(/^[\d.]+ KM$/);
        await expect(overlay.locator('.track-loading-body')).toBeInViewport({ ratio: 1 });
        await expect.poll(() => overlay.evaluate(node => node.style.getPropertyValue('--track-loading-art'))).toMatch(art);
        await expect.poll(() => page.evaluate(() => typeof window.trackLoadRelease)).toBe('function');
        await page.evaluate(() => { window.trackLoadHold = null; window.trackLoadRelease(); });
        await expect(overlay).toBeHidden();
        await page.evaluate(() => { delete window.trackLoadFirstOpacity; });
        await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', id);
      }

      await hold('neon');
      await page.locator('#lobby-tracks-toggle')[action]();
      await page.locator('#track-chooser [data-track="neon"]')[action]();
      await page.locator('#track-choose-confirm')[action]();
      await expect.poll(() => page.evaluate(() => window.trackLoadCoveredAtClose)).toBe(true);
      await verify('neon', /neon\.jpg/);

      await hold('harbor-circuit');
      await clickLobbyOption(page, 'button[data-race-mode="circuit"]', action);
      await verify('harbor-circuit', /^none$/);
      await expect(overlay).toHaveCount(1);
    });
  });
}

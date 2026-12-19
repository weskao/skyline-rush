import { clickLobbyOption } from './helpers/home-lobby.js';
import { expect, gotoHome, waitForWorldFrame, test } from './helpers/test.js';

const capturePortrait = process.env.CAPTURE_TRACK_LOADING_PORTRAIT === '1';
const profiles = [
  { width: 1440, height: 900, locale: 'en', touch: false },
  { width: 320, height: 568, locale: 'en', touch: true },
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
        localStorage.setItem('skyline-rush-unlocked', '["coast","neon","tokyo"]');
        // Hold only real published completion events; the game still builds and paints the scene.
        const dispatch = HTMLCanvasElement.prototype.dispatchEvent;
        HTMLCanvasElement.prototype.dispatchEvent = function (event) {
          if (this.id === 'world' && event.type === 'skyline:showcase-frame' && event.detail === window.trackLoadHold) {
            window.trackLoadRelease = () => dispatch.call(this, event);
            return true;
          }
          return dispatch.call(this, event);
        };
        // The first visible paint (after the modal top layer closes for a chooser confirm)
        // must already have the scrim, art, copy and rail, even if the test driver reads later.
        function capturePaint(target) {
          const route = window.trackLoadHold;
          requestAnimationFrame(() => {
            if (!route || target.hidden || target.dataset.state !== 'in' ||
              route !== window.trackLoadHold || window.trackLoadFirstPaint?.route === route) return;
            const style = getComputedStyle(target);
            if (style.visibility !== 'visible') return; // not painted yet
            const text = selector => target.querySelector(selector).textContent.trim();
            // Measure the same painted frame as the copy, before the cover can give up on a slow track.
            const elements = [
              '.track-loading-poster', '.track-loading-copy', '.track-loading-name',
              '.track-loading-status', '.track-loading-rail',
            ].map(selector => target.querySelector(selector));
            const [poster, copy, name, status, rail] = elements.map(element => element.getBoundingClientRect());
            const railStyle = getComputedStyle(elements[4]);
            const inside = rect => rect.left >= copy.left && rect.right <= copy.right &&
              rect.top >= copy.top && rect.bottom <= copy.bottom;
            const paint = window.trackLoadFirstPaint = {
              route, opacity: style.opacity, busy: target.getAttribute('aria-busy'),
              kicker: text('.track-loading-kicker'), name: text('.track-loading-name'), meta: text('.track-loading-meta'),
              art: target.style.getPropertyValue('--track-loading-art'), bodyRatio: null,
              segmentRepeat: railStyle.maskRepeat, railHasSlant: railStyle.transform !== 'none',
              layout: {
                accent: getComputedStyle(target, '::before').display,
                hasArt: getComputedStyle(elements[0]).visibility === 'visible' &&
                  poster.height >= 100 && poster.width >= 260,
                clear: poster.bottom < copy.top && inside(name) && inside(status) && inside(rail),
                edgeSpace: copy.left >= 12 && copy.right <= innerWidth - 12 && copy.bottom <= innerHeight - 16,
              },
            };
            const observer = new IntersectionObserver(([entry]) => {
              observer.disconnect();
              if (!target.hidden && target.dataset.state === 'in') paint.bodyRatio = entry.intersectionRatio;
            });
            observer.observe(target.querySelector('.track-loading-body'));
          });
        }
        // The chooser's exit fades it and its backdrop out: every frame of that fade must reveal the
        // cover, never a blank Home whose UI the open chooser hides (the blank screen after Confirm track).
        function recordExit(dialog) {
          const overlay = document.querySelector('#track-loading');
          const frames = window.trackLoadExitFrames = [];
          const sample = () => {
            if (!dialog.open || overlay.hidden) return;
            const visibility = selector => getComputedStyle(selector ? overlay.querySelector(selector) : overlay).visibility;
            frames.push(`${visibility()}/${visibility('.track-loading-name')}/${visibility('.track-loading-rail')}`);
            requestAnimationFrame(sample);
          };
          sample();
        }
        addEventListener('DOMContentLoaded', () => new MutationObserver(records => {
          for (const { target, attributeName } of records) {
            if (target.id === 'track-chooser' && attributeName === 'data-menu-leaving' &&
              target.hasAttribute('data-menu-leaving')) recordExit(target);
            if (target.id === 'track-loading' && !target.hidden) capturePaint(target);
            // Home must never show between the chooser's exit and the overlay.
            if (target.id === 'track-chooser' && !target.open) {
              const overlay = document.querySelector('#track-loading');
              window.trackLoadCoveredAtClose = !overlay.hidden;
              if (!overlay.hidden) capturePaint(overlay);
            }
          }
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'data-menu-leaving'] }));
      }, locale);
      await gotoHome(page);
      await waitForWorldFrame(page);
      const overlay = page.locator('#track-loading');
      const action = touch ? 'tap' : 'click';
      const hold = id => page.evaluate(route => { window.trackLoadHold = route; delete window.trackLoadRelease; }, id);
      async function verify(id, art) {
        if (capturePortrait && id === 'tokyo' && height > width && width <= 600) {
          await expect(overlay.locator('.track-loading-poster')).toBeVisible();
          await expect(page.locator('#track-chooser')).not.toHaveJSProperty('open', true);
          await page.screenshot({ path: test.info().outputPath('garage-ui-review-390x844-zh-TW-track-loading-tokyo.png') });
        }
        await expect.poll(() => page.evaluate(() => typeof window.trackLoadRelease)).toBe('function');
        // A scene can finish before the delayed cover reaches its first visible frame.
        await expect.poll(() => page.evaluate(() => {
          const paint = window.trackLoadFirstPaint;
          return paint && { route: paint.route, bodyRatio: paint.bodyRatio };
        })).toEqual({ route: id, bodyRatio: 1 });
        await page.evaluate(() => { window.trackLoadHold = null; window.trackLoadRelease(); });
        await expect(overlay).toBeHidden();
        await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', id);
        // Assert what the player actually saw, even if the completed overlay has since been hidden.
        const { layout, ...paint } = await page.evaluate(() => window.trackLoadFirstPaint ?? {});
        expect(paint).toEqual({
          route: id, opacity: '1', busy: 'true', bodyRatio: 1,
          kicker: locale === 'en' ? 'LOADING TRACK' : '載入賽道',
          name: (await page.locator('#lobby-track-name').textContent()).trim(),
          meta: expect.stringMatching(/^[\d.]+ KM$/), art: expect.stringMatching(art),
          segmentRepeat: 'round no-repeat', railHasSlant: true,
        });
        if (height > width && width <= 600) {
          expect(layout).toEqual({ accent: 'none', hasArt: true, clear: true, edgeSpace: true });
        }
      }

      const previewTrack = capturePortrait ? 'tokyo' : 'neon';
      if (capturePortrait) await page.evaluate(async () => {
        const base = document.baseURI;
        const art = new Image();
        art.src = new URL('track-teasers/tokyo.jpg', base).href;
        await art.decode();
      });
      await hold(previewTrack);
      await page.locator('#lobby-tracks-toggle')[action]();
      await page.locator(`#track-chooser [data-track="${previewTrack}"]`)[action]();
      await page.locator('#track-choose-confirm')[action]();
      await expect.poll(() => page.evaluate(() => window.trackLoadCoveredAtClose)).toBe(true);
      if (!touch) { // reduced motion (the touch profiles) closes the chooser without a fade
        const exit = await page.evaluate(() => window.trackLoadExitFrames ?? []); // settled: recorded before close
        expect(exit.length).toBeGreaterThan(0);
        expect(new Set(exit)).toEqual(new Set(['visible/visible/visible']));
      }
      await verify(previewTrack, capturePortrait ? /tokyo\.jpg/ : /neon\.jpg/);

      await hold('harbor-circuit');
      await clickLobbyOption(page, 'button[data-race-mode="circuit"]', action);
      await verify('harbor-circuit', /^none$/);
      await expect(overlay).toHaveCount(1);
    });
  });
}

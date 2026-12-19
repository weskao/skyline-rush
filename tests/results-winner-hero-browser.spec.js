import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { settled } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

// A real first place stages the raised-fist driver full size behind the Results
// screen on every device class; a lower place never shows it. RESULTS_HERO_SHOTS
// (the review capture workflow) adds the other UI-brief viewports and saves each
// screen as results-hero-<device>-<outcome>.png for a human review.
const review = !!process.env.RESULTS_HERO_SHOTS;
const touch = { hasTouch: true, isMobile: true };
const desktopViewport = { width: 1440, height: 900 };
const devices = [
  { name: 'phone-portrait', viewport: { width: 390, height: 844 }, ...touch },
  { name: 'phone-landscape', viewport: { width: 844, height: 390 }, ...touch },
  { name: 'desktop', viewport: desktopViewport },
  ...(review ? [
    { name: 'small-phone', viewport: { width: 320, height: 740 }, ...touch },
    { name: 'tablet-portrait', viewport: { width: 820, height: 1180 }, ...touch },
    { name: 'tablet-landscape', viewport: { width: 1180, height: 820 }, ...touch },
    { name: 'laptop', viewport: { width: 1280, height: 720 } },
    { name: 'laptop-hd', viewport: { width: 1366, height: 768 } },
    { name: 'wide-desktop', viewport: { width: 1920, height: 1080 } },
  ] : []),
];

for (const { name, ...options } of devices) {
  test.describe(`winner hero ${name}`, () => {
    const wideReview = name === 'wide-desktop';
    test.use({ ...options, viewport: wideReview ? desktopViewport : options.viewport, locale: 'zh-TW',
      reducedMotion: 'reduce', gameplaySearch: '?seed=12345',
      ...(review ? { deviceScaleFactor: 1 } : {}) });
    test.use({ keepAcquisitionOpen: wideReview });
    test.beforeEach(({ page }) => page.addInitScript(() => {
      localStorage.setItem('skyline-rush-locale', 'zh-TW');
      localStorage.setItem('skyline-rush-music', 'off');
      localStorage.setItem('skyline-rush-sound', 'off');
    }));
    // The wide review keeps native-size captures but gives each real race its own test budget.
    // Other devices still check that retrying after a win clears the hero.
    for (const outcome of wideReview ? ['first', 'eighth'] : ['both']) {
      const title = 'stages the first-place driver behind the results without covering them';
      test(wideReview ? `${title} (${outcome})` : title, async ({ gameplayPage: page }, info) => {
        test.setTimeout(ciTimeout(90_000));
        const body = page.locator('body');
        const overlay = page.locator('#race-overlay');
        const stage = overlay.locator(':scope > .result-winner-hero');
        const art = () => overlay.evaluate(el => {
          const stage = el.querySelector(':scope > .result-winner-hero');
          const after = getComputedStyle(stage, '::after');
          const box = stage.getBoundingClientRect();
          const hits = target => {
            const rect = target.getBoundingClientRect();
            if (!rect.width || rect.bottom < 0 || rect.top > innerHeight) return true;
            const x = rect.left + rect.width / 2;
            const y = Math.min(Math.max(rect.top + rect.height / 2, 1), innerHeight - 1);
            return target.contains(document.elementFromPoint(x, y));
          };
          return {
            image: after.backgroundImage, height: parseFloat(after.height), opacity: Number(after.opacity),
            hit: getComputedStyle(stage).pointerEvents, covers: box.width >= innerWidth - 1 && box.height >= innerHeight - 1,
            hidden: stage.getAttribute('aria-hidden'),
            controlsClear: ['#overlay-title', '#again-button'].every(selector => hits(el.querySelector(selector))),
            // The figure's raised fist starts below the brand mark, never on it.
            logoClear: (() => {
              const brand = document.querySelector('a.brand');
              if (!brand?.getClientRects().length) return true;
              const logo = brand.getBoundingClientRect();
              const top = parseFloat(after.top);
              const left = parseFloat(after.left), right = left + parseFloat(after.width);
              return right <= logo.left || left >= logo.right || top >= logo.bottom - 1;
            })(),
            statsPanel: getComputedStyle(el.querySelector('#result-stats')).getPropertyValue('--motorsport-panel').trim(),
          };
        });
        const race = async (win, opener) => {
          await (options.hasTouch ? page.locator(opener).tap() : page.locator(opener).click());
          // Use the standard desktop viewport for live software WebGL, then measure and
          // capture the real Results layout at 1920×1080 (same approach as the podium spec).
          await expect(body).toHaveAttribute('data-phase', /countdown|racing/);
          await page.evaluate(() => { window.gameplay.race.countdown = .01; });
          await expect(body).toHaveAttribute('data-phase', 'racing');
          await page.evaluate(win => {
            const { race } = window.gameplay;
            race.elapsed = 83;
            if (!win) for (const rival of race.rivals) rival.finishTime = 1;
            Object.assign(race.player, { distance: race.length - 1, speed: 62.5 });
          }, win);
          await expect(body).toHaveAttribute('data-phase', 'finished');
          if (wideReview && win) {
            // A fresh profile unlocks Neon here. Handling it explicitly keeps the
            // reward interaction out of the Results visibility assertion's budget.
            const reveal = page.locator('#acquisition-reveal');
            await expect(reveal).toBeVisible();
            await reveal.locator('.acquisition-continue').click();
            await expect(reveal).toBeHidden();
          }
          const content = overlay.locator('.overlay-content');
          await settled(content);
          if (wideReview) {
            await page.setViewportSize(options.viewport);
            await settled(content);
          }
        };
        const capture = outcome => review && page.screenshot({ path: info.outputPath(`results-hero-${name}-${outcome}.png`), scale: 'css' });

        // Large viewports load the world slowly on CPU-only CI; give the first frame room.
        await expect(page.locator('#world')).not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(60_000) });
        await expect(stage).toBeHidden();
        if (outcome !== 'eighth') {
          await race(true, '#start-button');
          await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', 'victory');
          await expect(stage).toBeAttached();
          let hero;
          await expect.poll(async () => { hero = await art(); return hero.image; }).toContain('/victory-driver@3x.webp');
          expect(hero.hit, 'the hero never takes a tap').toBe('none');
          expect(hero.covers, 'the hero spans the whole Results stage').toBe(true);
          expect(hero.height, 'the driver is staged large').toBeGreaterThanOrEqual(Math.min(options.viewport.width, options.viewport.height) * .55);
          expect(hero.opacity, 'the driver stays a backdrop under the text').toBeLessThan(.95);
          expect(hero.opacity).toBeGreaterThan(.3);
          expect(hero.hidden).toBe('true');
          expect(hero.controlsClear, 'the title and Retry stay clear of the hero').toBe(true);
          expect(hero.logoClear, 'the raised fist stays below the brand mark').toBe(true);
          expect(hero.statsPanel, 'the timing band lets the scene and driver show through').toMatch(/^#[0-9a-f]{6}[0-9a-f]{2}$/i);
          await capture('first');
        }

        if (outcome !== 'first') {
          await race(false, outcome === 'both' ? '#again-button' : '#start-button');
          await expect(page.locator('#overlay-title')).not.toHaveAttribute('data-outcome', 'victory');
          await expect(stage).toBeHidden();
          expect((await art()).image).not.toContain('victory-driver@3x.webp');
          await capture('eighth');
        }
      });
    }
  });
}

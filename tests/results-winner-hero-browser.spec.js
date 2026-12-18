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
const devices = [
  { name: 'phone-portrait', viewport: { width: 390, height: 844 }, ...touch },
  { name: 'phone-landscape', viewport: { width: 844, height: 390 }, ...touch },
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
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
    test.use({ ...options, locale: 'zh-TW', reducedMotion: 'reduce', gameplaySearch: '?seed=12345', ...(review ? { deviceScaleFactor: 1 } : {}) });
    test.beforeEach(({ page }) => page.addInitScript(() => {
      localStorage.setItem('skyline-rush-locale', 'zh-TW');
      localStorage.setItem('skyline-rush-music', 'off');
      localStorage.setItem('skyline-rush-sound', 'off');
    }));
    test('stages the first-place driver behind the results without covering them', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      const body = page.locator('body');
      const overlay = page.locator('#race-overlay');
      const stage = overlay.locator(':scope > .result-winner-hero');
      const retry = overlay.locator('#again-button');
      const art = () => stage.evaluate(el => {
        const after = getComputedStyle(el, '::after');
        const box = el.getBoundingClientRect();
        return { image: after.backgroundImage, height: parseFloat(after.height), opacity: Number(after.opacity),
          hit: getComputedStyle(el).pointerEvents, covers: box.width >= innerWidth - 1 && box.height >= innerHeight - 1 };
      });
      const race = async (win, opener) => {
        await (options.hasTouch ? page.locator(opener).tap() : page.locator(opener).click());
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
        await settled(overlay.locator('.overlay-content'));
      };
      const hits = locator => locator.evaluate(el => {
        const box = el.getBoundingClientRect();
        if (!box.width || box.bottom < 0 || box.top > innerHeight) return true;
        const x = box.left + box.width / 2, y = Math.min(Math.max(box.top + box.height / 2, 1), innerHeight - 1);
        return el.contains(document.elementFromPoint(x, y));
      });
      const capture = outcome => review && page.screenshot({ path: info.outputPath(`results-hero-${name}-${outcome}.png`), scale: 'css' });

      // Large viewports load the world slowly on CPU-only CI; give the first frame room.
      await expect(page.locator('#world')).not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(60_000) });
      await expect(stage).toBeHidden();
      await race(true, '#start-button');
      await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', 'victory');
      await expect(stage).toBeAttached();
      await expect.poll(async () => (await art()).image).toContain('/victory-driver@3x.webp');
      const hero = await art();
      expect(hero.hit, 'the hero never takes a tap').toBe('none');
      expect(hero.covers, 'the hero spans the whole Results stage').toBe(true);
      expect(hero.height, 'the driver is staged large').toBeGreaterThanOrEqual(Math.min(options.viewport.width, options.viewport.height) * .55);
      expect(hero.opacity, 'the driver stays a backdrop under the text').toBeLessThan(.95);
      expect(hero.opacity).toBeGreaterThan(.3);
      await expect(stage).toHaveAttribute('aria-hidden', 'true');
      for (const target of [page.locator('#overlay-title'), retry]) expect(await hits(target)).toBe(true);
      await capture('first');

      await race(false, '#again-button');
      await expect(page.locator('#overlay-title')).not.toHaveAttribute('data-outcome', 'victory');
      await expect(stage).toBeHidden();
      expect((await art()).image).not.toContain('victory-driver@3x.webp');
      await capture('eighth');
    });
  });
}

import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome, waitForWorldFrame } from './helpers/test.js';

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`race loader follows the first rendered grid frame with motion ${reducedMotion}`, async ({ page, gameplayURL }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize(reducedMotion === 'reduce' ? { width: 390, height: 844 } : { width: 844, height: 390 });
    await page.addInitScript(() => {
      if (!location.origin.startsWith('http')) return;
      localStorage.setItem('skyline-rush-locale', 'en');
      localStorage.setItem('skyline-rush-music', 'off');
      localStorage.setItem('skyline-rush-sound', 'off');
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: true }));
    });

    // Hold the real first-grid draw without depending on texture download or GPU compile speed in CI.
    await page.route(url => url.pathname === '/src/world.js', async route => {
      const response = await route.fetch();
      const source = await response.text();
      const anchor = 'const opening = drawFrame.prepareOpening';
      expect(source.split(anchor)).toHaveLength(2);
      const hold = "if (!snapshot && race.phase === 'countdown' && window.holdTestGrid) { window.testGridHeld = true; return frames.wait(snapshot); }";
      await route.fulfill({ response, body: source.replace(anchor, hold + '\n' + anchor) });
    });

    const countdown = page.locator('#countdown');
    const rail = countdown.locator('.race-loading-rail');
    const cover = page.locator('#track-loading');
    const canvas = page.locator('#world');
    const still = page.locator('#race-frame-still');
    try {
      await page.goto(gameplayURL);
      await waitForHome(page);
      await waitForWorldFrame(page);
      const selectedMapName = (await page.locator('#lobby-track-name').textContent()).trim();
      expect(selectedMapName).not.toBe('');
      await page.evaluate(() => { window.holdTestGrid = true; });
      // Read the screen in the task that hid the race view, before it can paint: a timer-raised cover leaves the bare
      // still (a plain gradient until its teaser decodes) on screen for as long as a scene-attach or warmup frame runs.
      await page.evaluate(() => {
        const canvas = document.querySelector('#world'), loader = document.querySelector('#track-loading');
        new MutationObserver((records, observer) => {
          if (!canvas.hasAttribute('data-frame-loading')) return;
          window.firstRaceWait = { coverShown: !loader.hidden, name: loader.querySelector('.track-loading-name').textContent };
          observer.disconnect();
        }).observe(canvas, { attributes: true, attributeFilter: ['data-frame-loading'] });
      });
      await page.locator('#start-button').click();
      await expect.poll(() => page.evaluate(() => window.testGridHeld)).toBe(true);
      await expect.poll(() => page.evaluate(() => window.firstRaceWait)).toEqual({ coverShown: true, name: selectedMapName });
      await expect(cover).toBeVisible({ timeout: ciTimeout(3000) });
      await expect(cover).toHaveAttribute('aria-busy', 'true');
      await expect(cover.locator('.track-loading-name')).toHaveText(selectedMapName);
      await expect(cover.locator('.track-loading-status')).toHaveText('Preparing scenery…');
      const size = await cover.evaluate(el => {
        const box = el.getBoundingClientRect();
        return [box.left, box.top, box.right - innerWidth, box.bottom - innerHeight];
      });
      expect(size).toEqual([0, 0, 0, 0]);
      await expect(countdown).toHaveAttribute('data-step', 'loading');
      await expect(canvas).toBeHidden();
      await expect(page.locator('#track-swipe-scenes')).toHaveCount(1);
      await expect(still).toBeVisible();
      await expect(still).toHaveAttribute('src', /track-teasers\/coast\.jpg/);
      await expect(still).toHaveCSS('object-fit', 'cover');
      await expect(cover.locator('.track-loading-rail')).toBeVisible();
      await expect(rail).toBeHidden(); // no competing loader over the full-screen animation
      await expect(countdown).toBeHidden();
    } finally {
      await page.evaluate(() => { window.holdTestGrid = false; });
    }

    await expect(canvas).toBeVisible();
    await expect(cover).toBeHidden();
    await expect(still).toBeHidden();
    await expect(rail).toBeHidden();
    await expect(page.locator('#race-status')).toHaveText('RACING');
  });
}

import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes } from './helpers/home-lobby.js';
import { expect, gotoHome, test } from './helpers/test.js';

const probe = (page) => page.evaluate(() => {
  const hit = el => {
    const r = el.getBoundingClientRect();
    return r.height > 0 && [r.top + 5, r.top + r.height / 2, r.bottom - 5].every(y =>
      el.contains(document.elementFromPoint(r.left + r.width / 2, y)));
  };
  return {
    modes: [...document.querySelectorAll('#lobby-mode-options button[data-race-mode]')].filter(hit).length,
    back: hit(document.querySelector('#mode-gallery-back')),
    start: hit(document.querySelector('#start-button')),
  };
});

for (const [width, height, locale] of [[568, 320, 'en'], [844, 390, 'en'], [844, 390, 'zh-TW']]) {
  test.describe(`${width}x${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('short landscape Mode shows choices and keeps Back touchable and restores Start', async ({ page }) => {
      test.setTimeout(ciTimeout(60_000));
      await page.addInitScript(value => localStorage.setItem('skyline-rush-locale', value), locale);
      await gotoHome(page);
      await openLobbyModes(page, 'tap');
      const mode = page.locator('#lobby-modes-toggle');
      await expect(mode).toHaveAttribute('aria-expanded', 'true');
      await expect.poll(() => probe(page)).toEqual({ modes: expect.any(Number), back: true, start: false });
      await expect.poll(async () => (await probe(page)).modes).toBeGreaterThan(0);
      const option = page.locator('button[data-race-mode="custom"]');
      await option.tap();
      await expect(option).toHaveAttribute('aria-pressed', 'true');
      await page.locator('#mode-gallery-done').tap();
      await expect(mode).toHaveAttribute('aria-expanded', 'false');
      await expect(mode).toBeFocused();
      await expect.poll(async () => (await probe(page)).start).toBe(true);
      await page.locator('#start-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
    });
  });
}

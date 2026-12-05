import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, test } from './helpers/test.js';

const layout = (page) => page.evaluate(() => {
  const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
  const hit = (selector) => {
    const el = document.querySelector(selector);
    const r = el.getBoundingClientRect();
    return [r.top + 7, r.top + r.height / 2, r.bottom - 7].every(y =>
      el.contains(document.elementFromPoint(r.left + r.width / 2, y)));
  };
  const preview = rect('#home-mode-preview');
  const accountButtons = [...document.querySelectorAll('.home-intro-topbar :is(button, summary)')].filter(el => el.getClientRects().length);
  return {
    previewClear: accountButtons.every(el => {
      const box = el.getBoundingClientRect();
      return preview.top >= box.bottom + 4 || preview.left >= box.right + 4 ||
        preview.right <= box.left - 4 || preview.bottom <= box.top - 4;
    }),
    previewClearsTrack: preview.bottom <= rect('.lobby-race-heading').top - 4,
    nextCameraClear: hit('#showcase-camera-next'),
    prevCameraClear: hit('#showcase-camera-prev'),
    startClear: hit('#start-button'),
  };
});

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

for (const locale of ['en', 'zh-TW']) {
  test(`320 × 568 compact Home ${locale}: wallet, preview and camera do not cover controls`, async ({ page }) => {
    test.setTimeout(ciTimeout(60_000));
    await page.addInitScript(value => localStorage.setItem('skyline-rush-locale', value), locale);
    await gotoHome(page);
    await expect(page.locator('#home-mode-preview')).toBeVisible();
    await expect.poll(() => layout(page)).toEqual({
      previewClear: true,
      previewClearsTrack: true,
      nextCameraClear: true,
      prevCameraClear: true,
      startClear: true,
    });
    const camera = page.locator('#showcase-camera-name');
    const before = await camera.innerText();
    await page.locator('#showcase-camera-next').tap();
    await expect(camera).not.toHaveText(before);
    await page.locator('#showcase-camera-prev').tap();
    await expect(camera).toHaveText(before);
  });
}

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

const actionDockScenarios = [
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1024, height: 768, touch: true },
  { width: 820, height: 1180, touch: true },
  { width: 320, height: 568, touch: true },
  { width: 390, height: 844, touch: true },
  { width: 568, height: 320, touch: true },
  { width: 844, height: 390, touch: true, fold: 'vertical' },
  { width: 600, height: 900, touch: true, fold: 'horizontal' },
  { width: 1366, height: 768, forcedColors: 'active' },
];

for (const { width, height, touch = false, fold, forcedColors = 'none' } of actionDockScenarios) {
  const label = [`${width} × ${height}`, fold, forcedColors === 'active' && 'forced colors'].filter(Boolean).join(' ');
  test.describe(label, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, forcedColors });
    test('Home shortcuts have no shared backplate and remain usable', async ({ page }) => {
      test.setTimeout(ciTimeout(60_000));
      if (fold) {
        const segments = fold === 'vertical'
          ? [{ left: 0, top: 0, width: 410, height }, { left: 434, top: 0, width: 410, height }]
          : [{ left: 0, top: 0, width, height: 438 }, { left: 0, top: 462, width, height: 438 }];
        await page.addInitScript(value => {
          Object.defineProperty(window, 'viewport', { configurable: true, value: undefined });
          Object.defineProperty(window, 'getWindowSegments', { configurable: true, value: () => value });
        }, segments);
      }
      await gotoHome(page);
      if (fold) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', fold);
      const dock = page.locator('#intro .intro-actions');
      await expect(dock).toHaveCSS('background-image', 'none');
      await expect(dock).toHaveCSS('background-color', /, 0\)$/);
      await expect(dock).toHaveCSS('border-top-style', 'none');
      await expect(dock).toHaveCSS('box-shadow', 'none');
      const actions = '#garage-button, .history-button, #practice-button, #start-button';
      await expect.poll(() => dock.locator(actions).evaluateAll(buttons => buttons.filter(button => {
        const rect = button.getBoundingClientRect();
        return !button.disabled && rect.width > 0 && rect.height > 0 && button.contains(
          document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
      }).length)).toBe(4);
      if (fold === 'horizontal') {
        const version = page.locator('#whats-new-open');
        await expect(version).toBeVisible();
        const [footer, start, shortcuts] = await Promise.all([
          version.boundingBox(), dock.locator('#start-button').boundingBox(), dock.boundingBox(),
        ]);
        expect(footer.y).toBeGreaterThanOrEqual(start.y + start.height + 7);
        expect(footer.x).toBeGreaterThanOrEqual(shortcuts.x + shortcuts.width);
      }
      if (forcedColors === 'none') {
        const plates = await dock.locator(actions).evaluateAll(buttons => buttons.filter(button =>
          [null, '::before', '::after'].some(layer => getComputedStyle(button, layer).backgroundImage !== 'none')
        ).length);
        expect(plates).toBe(4);
      }
    });
  });
}

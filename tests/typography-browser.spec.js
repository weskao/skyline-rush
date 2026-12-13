import { expect, settled, test, waitForHome } from './helpers/test.js';
import { resizeTo } from './helpers/viewport.js';
import { ciTimeout } from './helpers/ci.js';

const sizes = [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024], [1440, 900], [1920, 1080]];

async function checkText(locator) {
  const geometry = await locator.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const box = el.getBoundingClientRect();
    const text = range.getBoundingClientRect();
    return {
      horizontal: text.left >= Math.max(0, box.left) - 1 && text.right <= Math.min(innerWidth, box.right) + 1,
      vertical: text.top >= Math.max(0, box.top) - 1 && text.bottom <= Math.min(innerHeight, box.bottom) + 1,
      page: document.documentElement.scrollWidth <= innerWidth,
    };
  });
  expect(geometry, `${locator} text bounds`).toEqual({ horizontal: true, vertical: true, page: true });
}

for (const [locale, font] of [['en', 'Inter'], ['zh-TW', 'Noto Sans TC']]) {
  test(`local ${font} typography fits from startup to Home`, async ({ page }, info) => {
    test.setTimeout(ciTimeout(60000));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(value => {
      sessionStorage.removeItem('skyline-rush-startup-skip');
      localStorage.setItem('skyline-rush-locale', value);
      localStorage.setItem('skyline-rush-music', 'off');
    }, locale);
    await page.goto('/');
    const tagline = page.locator('#startup-tagline');
    await expect(tagline).toBeVisible();
    await expect(tagline).toHaveCSS('font-family', new RegExp(font));
    await expect.poll(() => page.evaluate(() => [...document.fonts]
      .filter(face => face.status === 'loaded')
      .map(face => face.family.replaceAll('"', '').replaceAll("'", '')))).toContain(font);
    await checkText(tagline);
    await page.screenshot({ path: info.outputPath('startup.png'), animations: 'disabled' });
    await page.locator('#startup-enter').click();
    await waitForHome(page);
    await settled(page.locator('#intro'));
    for (const [width, height] of sizes) {
      await test.step(`${width}×${height}`, async () => {
        await resizeTo(page, width, height);
        for (const selector of ['#lobby-track-name', '#lobby-mode-name', '#start-button > span']) {
          const label = page.locator(selector);
          await expect(label).toBeVisible();
          await checkText(label);
        }
        if (width === 390 || width === 844 || width === 1440) {
          await page.screenshot({ path: info.outputPath(`home-${width}.png`), animations: 'disabled' });
        }
      });
    }
  });
}

test.describe('font fallback on touch screens', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });

  test('Traditional Chinese labels fit when local webfonts fail', async ({ page }) => {
    await page.route('**/fonts/*.woff2', route => route.abort());
    await page.addInitScript(() => {
      localStorage.setItem('skyline-rush-locale', 'zh-TW');
      localStorage.setItem('skyline-rush-music', 'off');
    });
    await page.goto('/');
    await waitForHome(page);
    await settled(page.locator('#intro'));
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[320, 568], [844, 390]]) {
      await resizeTo(page, width, height);
      const play = page.locator('#start-button');
      await play.scrollIntoViewIfNeeded();
      await checkText(play.locator('> span'));
      await play.click({ trial: true });
    }
  });
});
